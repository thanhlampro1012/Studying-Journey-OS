import { expect, test } from '@playwright/test'
import { cloudSession, mockHost } from './helpers'

test.use({ serviceWorkers: 'block' })

test('Codeforces Cloud chỉ ghi mốc sau khi lưu bài và tách thời gian chờ theo tài khoản', async ({ page, context }) => {
  await cloudSession(page)
  const writes: string[] = []
  const handles: string[] = []
  const rows: Record<string, unknown>[] = []
  const syncedAt = new Date().toISOString()
  const problem = { contestId: 20, index: 'C', name: 'Dijkstra?', rating: 1900, tags: ['graphs'] }
  const submissions = ['WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'OK'].map((verdict, i) => ({
    id: i + 1, creationTimeSeconds: 1700000000 + i, verdict, problem,
  }))
  await context.route(mockHost + '/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (path.endsWith('/codeforces-sync')) {
      handles.push(req.postDataJSON().handle)
      return route.fulfill({ json: { cached: false, stale: false, syncedAt, submissions } })
    }
    if (path.endsWith('/algo_problems')) {
      if (req.method() === 'POST') {
        writes.push('problems')
        if (writes.length === 1) return route.fulfill({ status: 403, json: { message: 'Chưa lưu được bài' } })
        const [row] = req.postDataJSON()
        rows.push({ ...row, id: 'cf-20c', created_at: syncedAt })
        return route.fulfill({ status: 201, body: '' })
      }
      const offset = Number(new URL(req.url()).searchParams.get('offset'))
      const batch = rows.slice(offset)
      return route.fulfill({ json: batch, headers: {
        'access-control-expose-headers': 'content-range',
        'content-range': batch.length ? '0-0/1' : `*/${rows.length}`,
      } })
    }
    if (path.endsWith('/sync_checkpoints') && req.method() === 'POST') {
      writes.push('checkpoint')
      expect(req.postDataJSON()).toMatchObject({ source_key: 'codeforces:student', last_synced_at: syncedAt, metadata_json: { submissions: 3 } })
      return route.fulfill({ status: 201, body: '' })
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })

  await page.goto('algo')
  const form = page.getByRole('form', { name: 'Đồng bộ Codeforces' })
  const sync = form.getByRole('button', { name: 'Đồng bộ' })
  await form.getByLabel('Codeforces').fill('Student')
  await sync.click()
  await expect(form.getByRole('alert')).toContainText('Chưa lưu được bài')
  expect(writes).toEqual(['problems'])
  await sync.click()
  await expect(form.getByRole('status')).toContainText('1 bài mới')
  await expect(page.getByRole('list', { name: 'Danh sách bài' })).toContainText('Dijkstra?')
  expect(rows).toMatchObject([{ external_id: 'CF-20C', wrong_attempts: 2, status: 'needs_review' }])
  expect(writes).toEqual(['problems', 'problems', 'checkpoint'])
  await page.reload()
  await sync.click()
  await expect(form.getByRole('alert')).toContainText('Vừa đồng bộ xong')
  expect(handles).toEqual(['Student', 'Student'])

  await page.close()
  rows.length = 0
  const other = await context.newPage()
  await cloudSession(other, undefined, '02020202-0202-4202-8202-020202020202')
  await other.goto('algo')
  await expect(other.getByRole('textbox', { name: 'Codeforces' })).toHaveValue('')
})

test('Codeforces Cloud phân biệt quá tải và sai handle, cho thử lại khi chưa có cache', async ({ page }) => {
  await cloudSession(page)
  const handles: string[] = []
  await page.route(mockHost + '/**', async (route) => {
    const req = route.request()
    if (req.url().endsWith('/codeforces-sync')) {
      handles.push(req.postDataJSON().handle)
      if (handles.length === 1) return route.fulfill({ status: 503, json: { error: 'Codeforces đang gặp sự cố, thử lại sau' } })
      if (handles.length === 2) return route.fulfill({ status: 400, json: { error: 'handle: User with handle typo not found' } })
      return route.fulfill({ json: { cached: true, stale: false, syncedAt: new Date().toISOString(), submissions: [] } })
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  await page.goto('algo')
  const form = page.getByRole('form', { name: 'Đồng bộ Codeforces' })
  const input = form.getByLabel('Codeforces')
  const sync = form.getByRole('button')
  await input.fill('typo')
  await sync.click()
  await expect(form.getByRole('alert')).toContainText('Codeforces đang gặp sự cố, thử lại sau')
  await sync.click()
  await expect(form.getByRole('alert')).toContainText('Không tìm thấy handle')
  await input.fill('student')
  await sync.click()
  await expect(form.getByRole('status')).toContainText('từ thiết bị khác')
  expect(handles).toEqual(['typo', 'typo', 'student'])
})

test('Codeforces không tính lại 30 phút khi nhận dữ liệu cũ lúc bảo trì', async ({ page }) => {
  await cloudSession(page)
  let calls = 0
  const writes: string[] = []
  await page.route(mockHost + '/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/codeforces-sync')) {
      calls++
      const syncedAt = new Date(Date.now() - (calls === 1 ? 3600000 : 60000)).toISOString()
      return route.fulfill({ json: { cached: true, stale: calls === 1, syncedAt, submissions: [] } })
    }
    if (route.request().method() === 'POST' && /\/(algo_problems|sync_checkpoints)$/.test(path)) writes.push(path)
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  await page.goto('algo')
  const form = page.getByRole('form', { name: 'Đồng bộ Codeforces' })
  await form.getByLabel('Codeforces').fill('Student')
  await form.getByRole('button').click()
  await expect(form.getByRole('status')).toContainText('đang bảo trì')
  await form.getByRole('button').click()
  await expect(form.getByRole('status')).toContainText('từ thiết bị khác')
  expect(calls).toBe(2)
  expect(writes).toEqual([])
})
