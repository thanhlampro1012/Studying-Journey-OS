import { expect, test, type Page } from '@playwright/test'

const state = 'a'.repeat(64)
const userId = '01010101-0101-4101-8101-010101010101'
const mockHost = 'https://studyos-e2e.invalid'

async function cloudSession(page: Page) {
  const expires = Math.floor(Date.now() / 1000) + 3600
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const jwt = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: userId, exp: expires, role: 'authenticated' }), 'dGVzdA'].join('.')
  await page.addInitScript((fixture) => {
    localStorage.setItem('studyos.dataMode', 'cloud')
    localStorage.setItem('sb-studyos-e2e-auth-token', JSON.stringify({
      access_token: fixture.jwt, refresh_token: 'test-only', expires_at: fixture.expires, expires_in: 3600, token_type: 'bearer',
      user: { id: fixture.userId, aud: 'authenticated', email: 'student@example.test', app_metadata: {}, user_metadata: {} },
    }))
    sessionStorage.setItem('studyos.driveOAuthState', JSON.stringify({ state: fixture.state, createdAt: Date.now() }))
  }, { jwt, expires, userId, state })
}

test.use({ serviceWorkers: 'block' })

test('Drive opens before the first sync completes and searches beyond file 500', async ({ page }) => {
  await cloudSession(page)
  let exchanges = 0
  let synced = false
  const gate = Promise.withResolvers<void>()
  await page.route(mockHost + '/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/google-drive')) {
      const body = route.request().postDataJSON()
      if (body.action === 'exchange') {
        exchanges++
        expect(body.deferSync).toBe(true)
        return route.fulfill({ json: { connected: true } })
      }
      if (body.action === 'sync') {
        await gate.promise
        synced = true
        return route.fulfill({ json: { sync: { mode: 'full', added: 501, removed: 0 } } })
      }
      return route.fulfill({ json: { connected: true, initialSyncPending: !synced } })
    }
    if (url.pathname.endsWith('/drive_resources') && synced) {
      const offset = Number(url.searchParams.get('offset'))
      const size = Math.min(Number(url.searchParams.get('limit')), 501 - offset)
      const rows = Array.from({ length: size }, (_, n) => ({
        id: String(offset + n), drive_file_id: String(offset + n), file_name: 'Lecture ' + (offset + n + 1) + '.pdf',
        mime_type: 'application/pdf', file_size_bytes: 99, drive_modified_at: null, subject_id: null,
      }))
      return route.fulfill({ json: rows, headers: { 'content-range': offset + '-' + (offset + size - 1) + '/501' } })
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  try {
    await page.goto('drive-callback?code=test-code&state=' + state)
    await expect(page.getByRole('dialog', { name: 'Google Drive' })).toBeVisible()
    await expect(page.getByText('Đã kết nối. Đang đồng bộ tài liệu lần đầu…')).toBeVisible()
  } finally {
    gate.resolve()
  }
  await expect(page.getByRole('button', { name: /Xem thêm/ })).toBeVisible()
  await page.getByRole('textbox', { name: 'Lọc tài liệu Drive' }).fill('Lecture 501')
  await expect(page.getByText('Lecture 501.pdf', { exact: true })).toBeVisible()
  await page.goto('drive-callback')
  await expect(page.getByRole('dialog', { name: 'Google Drive' })).toBeVisible()
  expect(exchanges).toBe(1)
})

test('an invalid Drive return shows a recovery link without exchanging the code', async ({ page }) => {
  await cloudSession(page)
  let exchanges = 0
  await page.route(mockHost + '/**', (route) => {
    if (route.request().url().endsWith('/google-drive')) {
      if (route.request().postDataJSON().action === 'exchange') exchanges++
      return route.fulfill({ json: { connected: false } })
    }
    return route.fulfill({ json: [] })
  })
  await page.goto('drive-callback?code=test-code&state=wrong')
  await expect(page.getByRole('alert').filter({ hasText: 'không khớp' })).toBeVisible()
  await page.getByRole('link', { name: 'Mở thư viện Google Drive' }).click()
  await expect(page.getByRole('button', { name: 'Kết nối Google Drive' })).toBeVisible()
  expect(exchanges).toBe(0)
})

test('a stalled exchange leaves a way back to the library', async ({ page }) => {
  await cloudSession(page)
  const gate = Promise.withResolvers<void>()
  await page.route(mockHost + '/**', async (route) => {
    if (route.request().url().endsWith('/google-drive')) {
      if (route.request().postDataJSON().action === 'exchange') await gate.promise
      return route.fulfill({ json: { connected: true } })
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  await page.clock.install()
  try {
    await page.goto('drive-callback?code=slow&state=' + state)
    const link = page.getByRole('link', { name: 'Mở thư viện Google Drive' })
    await expect(link).toBeVisible()
    await page.clock.fastForward(36_000)
    await expect(page.getByRole('alert').filter({ hasText: /máy chủ/i })).toBeVisible()
    await link.click()
    await expect(page.getByRole('dialog', { name: 'Google Drive' })).toBeVisible()
  } finally {
    gate.resolve()
  }
})
