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
  await page.getByRole('tab', { name: /Đã đồng bộ/ }).click()
  await expect(page.getByRole('button', { name: /Xem thêm/ })).toBeVisible()
  await page.getByRole('textbox', { name: 'Lọc tài liệu Drive' }).fill('Lecture 501')
  await expect(page.getByText('Lecture 501.pdf', { exact: true })).toBeVisible()
  await page.goto('drive-callback')
  await expect(page.getByRole('dialog', { name: 'Google Drive' })).toBeVisible()
  expect(exchanges).toBe(1)
})

test('browse Drive like drive.google.com: enter a folder, go back by breadcrumb, search, open a file', async ({ page }) => {
  await cloudSession(page)
  await page.route(mockHost + '/**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/google-drive')) {
      const body = route.request().postDataJSON()
      if (body.action === 'token') return route.fulfill({ json: { accessToken: 'test-token', expiresIn: 3600 } })
      return route.fulfill({ json: { connected: true, initialSyncPending: false } })
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  const pdf = 'application/pdf'
  await page.route('https://www.googleapis.com/drive/v3/files**', (route) => {
    const url = new URL(route.request().url())
    expect(route.request().headers().authorization).toBe('Bearer test-token')
    if (url.pathname.endsWith('/md-1') && url.searchParams.get('alt') === 'media') {
      return route.fulfill({ body: '# Ghi chú\n\nNội dung', contentType: 'text/markdown' })
    }
    const q = url.searchParams.get('q') ?? ''
    const files = q.startsWith("'root' in parents")
      ? [
          { id: 'f-1', name: 'Mạng máy tính', mimeType: 'application/vnd.google-apps.folder' },
          { id: 'p-1', name: 'Đề cương.pdf', mimeType: pdf, size: '2048' },
          { id: 'form-1', name: 'Khảo sát', mimeType: 'application/vnd.google-apps.form' },
        ]
      : q.startsWith("'f-1' in parents")
        ? [{ id: 'md-1', name: 'ghi-chu.md', mimeType: 'text/markdown', size: '20' }]
        : q.startsWith('name contains')
          ? [{ id: 'p-2', name: 'Bài 1 - OSI.pdf', mimeType: pdf }]
          : []
    return route.fulfill({ json: { files } })
  })

  await page.goto('drive-callback')
  const dialog = page.getByRole('dialog', { name: 'Google Drive' })
  await expect(dialog.getByRole('tab', { name: 'Duyệt thư mục' })).toHaveAttribute('aria-selected', 'true')
  await expect(dialog.getByRole('button', { name: /Đề cương\.pdf/ })).toBeVisible()
  // File Google Forms không xuất được -> hiện nhưng không bấm được
  await expect(dialog.getByRole('button', { name: /Khảo sát/ })).toBeDisabled()

  await dialog.getByRole('button', { name: 'Mạng máy tính' }).click()
  const crumbs = dialog.getByRole('list', { name: 'Đường dẫn' })
  await expect(crumbs.getByRole('button', { name: 'Mạng máy tính' })).toHaveAttribute('aria-current', 'page')
  await expect(dialog.getByRole('button', { name: /ghi-chu\.md/ })).toBeVisible()
  await crumbs.getByRole('button', { name: 'Drive của tôi' }).click()
  await expect(dialog.getByRole('button', { name: /Đề cương\.pdf/ })).toBeVisible()

  await dialog.getByRole('textbox', { name: /Tìm theo tên/ }).fill('osi')
  await expect(dialog.getByRole('button', { name: /Bài 1 - OSI\.pdf/ })).toBeVisible()
  await expect(dialog.getByText('Kết quả cho “osi”')).toBeVisible()

  await dialog.getByRole('textbox', { name: /Tìm theo tên/ }).fill('')
  await dialog.getByRole('button', { name: 'Mạng máy tính' }).click()
  await dialog.getByRole('button', { name: /ghi-chu\.md/ }).click()
  await expect(dialog).toBeHidden() // đã tải về máy và mở trong Reader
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
