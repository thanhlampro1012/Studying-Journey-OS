import { expect, test } from '@playwright/test'
import { cloudSession, mockHost } from './helpers'

test('Cloud chưa chạy 009: giữ nháp sau khi tải lại và không ghi đề rỗng', async ({ page }) => {
  await cloudSession(page)
  const writes: string[] = []
  await page.route(mockHost + '/**', (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'POST' && path.includes('exam')) {
      writes.push(path)
      return route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Missing RPC' } })
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  await page.goto('exam?compose=')
  const form = page.getByRole('form', { name: 'Soạn đề ôn tập' })
  await form.getByLabel('Tên đề').fill('Ôn Toán')
  await form.getByLabel('Câu hỏi', { exact: true }).fill('Hai cộng ba?')
  await form.getByLabel('Đáp án mẫu', { exact: true }).fill('5')
  await form.getByRole('button', { name: 'Lưu đề và luyện tập' }).click()
  await expect(form.getByRole('alert')).toContainText('009')
  await page.reload()
  await expect(form.getByRole('textbox', { name: 'Câu hỏi', exact: true })).toHaveValue('Hai cộng ba?')
  expect(writes).toEqual(['/rest/v1/rpc/create_study_exam'])
})

test('Cloud: nộp khi mất mạng, đăng nhập lại, đồng bộ trước câu sai và đọc ở thiết bị thứ hai', async ({ page, context, browser }) => {
  test.setTimeout(60_000)
  await cloudSession(page)
  const created = '2026-12-08T01:00:00Z'
  const bank = {
    id: '11111111-1111-4111-8111-111111111111', subject_id: null, title: 'Đề Cloud', description: null,
    time_limit_minutes: 10, source_type: 'manual', created_at: created,
    exam_questions: [{
      id: 'q1', chapter_tag: 'Toán', question_type: 'short_answer', prompt_md: 'Hai cộng hai bằng mấy?',
      options_json: [], correct_answer_json: '4', difficulty: 1, explanation_md: null, created_at: created,
    }],
  }
  const writes: string[] = []
  let attempt: { id: string } | undefined
  let rejectedMistakeId: string | undefined
  let disconnected = false
  await context.route(mockHost + '/**', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (disconnected) return route.abort('internetdisconnected')
    if (url.pathname.endsWith('/exam_banks')) return route.fulfill({ json: [bank] })
    if (url.pathname.endsWith('/exam_attempts')) {
      if (request.method() === 'POST') {
        writes.push('attempt')
        attempt = request.postDataJSON()
        expect(url.searchParams.get('on_conflict')).toBe('id')
        expect(request.headers().prefer).toContain('ignore-duplicates')
      }
      return route.fulfill({ json: attempt ? [attempt] : [] })
    }
    if (url.pathname.endsWith('/mistake_vault') && request.method() === 'POST') {
      expect(request.postDataJSON().source_attempt_id).toBe(attempt?.id)
      if (!rejectedMistakeId) {
        rejectedMistakeId = request.postDataJSON().id
        return route.fulfill({ status: 403, json: { code: '42501', message: 'Denied' } })
      }
      expect(request.postDataJSON().id).toBe(rejectedMistakeId)
      writes.push('mistake')
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  await page.goto('exam/' + bank.id)
  await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
  await page.getByLabel('Đáp án', { exact: true }).fill('5')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  disconnected = true
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByLabel('Đáp án', { exact: true })).toHaveValue('5')
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await expect(page.getByText(/Đúng 0\/1/)).toBeVisible()
  const resultUrl = page.url()
  const id = new URL(resultUrl).pathname.split('/').at(-1)
  await page.reload()
  await expect(page.getByText(/Đúng 0\/1/)).toBeVisible()
  await page.getByRole('link', { name: 'Kho lỗi sai' }).last().click()
  await expect(page.getByText('Hai cộng hai bằng mấy?').first()).toBeVisible()
  expect(writes).toEqual([])
  await page.close()
  disconnected = false
  await context.setOffline(false)
  const other = await context.newPage()
  await cloudSession(other, undefined, '02020202-0202-4202-8202-020202020202')
  await other.goto(resultUrl)
  await expect(other.getByText(/Không tìm thấy lượt thi/)).toBeVisible()
  expect(writes).toEqual([])
  await other.close()

  const reopened = await context.newPage()
  await cloudSession(reopened)
  await reopened.goto(resultUrl)
  await expect(reopened.getByText(/Đúng 0\/1/)).toBeVisible()
  await expect(reopened.getByText('1 thay đổi không gửi được').first()).toBeVisible()
  await expect(reopened.getByText('Đã đồng bộ', { exact: true })).toHaveCount(0)
  expect(writes).toEqual(['attempt'])
  await reopened.getByRole('button', { name: 'Thử lại', exact: true }).first().click()
  await expect(reopened.getByText('Đã đồng bộ', { exact: true }).first()).toBeVisible()
  expect(writes).toEqual(['attempt', 'mistake'])
  expect(attempt?.id).toBe(id)

  const second = await browser.newPage({ viewport: { width: 375, height: 812 } })
  try {
    await cloudSession(second)
    await second.route(mockHost + '/**', (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/exam_attempts') && url.searchParams.get('id') === `eq.${id}`) return route.fulfill({ json: [attempt] })
      return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
    })
    await second.goto(resultUrl)
    await expect(second.getByText(/Đúng 0\/1/)).toBeVisible()
  } finally {
    await second.close()
  }
})
