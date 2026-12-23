import { expect, test, type Route } from '@playwright/test'
import { NewExamBankSchema } from '../../src/types/exam'
import { cloudSession, mockHost } from './helpers'

function singleRow(route: Route, row: unknown) {
  const offset = Number(new URL(route.request().url()).searchParams.get('offset'))
  const rows = row && offset === 0 ? [row] : []
  return route.fulfill({ json: rows, headers: {
    'access-control-expose-headers': 'Content-Range',
    'content-range': rows.length ? '0-0/1' : row ? '*/1' : '*/0',
  } })
}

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
  await form.getByRole('button', { name: 'Lưu đề và làm thử' }).click()
  await expect(form.getByRole('alert')).toContainText('009')
  await page.reload()
  await expect(form.getByRole('textbox', { name: 'Câu hỏi', exact: true })).toHaveValue('Hai cộng ba?')
  expect(writes).toEqual(['/rest/v1/rpc/create_study_exam'])
})

test('Cloud: tạo đề hai câu, nộp offline, đăng nhập lại và đối chiếu lịch sử, lỗi sai, báo cáo trên thiết bị thứ hai', async ({ page, context, browser }) => {
  test.setTimeout(90_000)
  await cloudSession(page)
  const bankId = '11111111-1111-4111-8111-111111111111'
  const questions = ['Hai cộng hai bằng mấy?', 'Ba cộng ba bằng mấy?'] as const
  let bank: Record<string, unknown> | undefined
  const bankWrites: string[] = []
  const writes: string[] = []
  let attempt: { id: string; user_id: string } | undefined
  let mistake: Record<string, unknown> | undefined
  let rejectedMistakeId: string | undefined
  let disconnected = false
  await context.route(mockHost + '/**', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (disconnected) return route.abort('internetdisconnected')
    if (request.method() === 'POST' && /\/(create_study_exam|exam_banks|exam_questions)$/.test(url.pathname)) {
      bankWrites.push(url.pathname)
      const input = NewExamBankSchema.parse(request.postDataJSON().p_bank)
      expect(input.sourceType).toBe('manual')
      expect(input.questions.map((q) => q.promptMd)).toEqual(questions)
      expect(input.questions.map((q) => q.correctAnswer)).toEqual([['4'], ['6']])
      const rows = input.questions.map((q, i) => ({
        id: `q${i}`, chapter_tag: q.chapterTag, question_type: q.questionType, prompt_md: q.promptMd,
        options_json: q.options, correct_answer_json: q.correctAnswer, difficulty: q.difficulty,
        explanation_md: q.explanationMd, created_at: new Date(Date.UTC(2026, 11, 8, 0, 0, 0, i + 1)).toISOString(),
      }))
      const created = {
        id: bankId, subject_id: input.subjectId, title: input.title, description: input.description,
        time_limit_minutes: input.timeLimitMinutes, source_type: input.sourceType, created_at: new Date().toISOString(),
        exam_questions: rows,
      }
      // Khi đọc lại, thứ tự hàng từ REST có thể khác thứ tự tạo của RPC.
      bank = { ...created, exam_questions: [...rows].reverse() }
      return route.fulfill({ json: created })
    }
    if (url.pathname.endsWith('/exam_banks')) return singleRow(route, bank)
    if (url.pathname.endsWith('/exam_attempts')) {
      if (request.method() === 'POST') {
        writes.push('attempt')
        attempt = request.postDataJSON()
        expect(url.searchParams.get('on_conflict')).toBe('id')
        expect(request.headers().prefer).toContain('ignore-duplicates')
      }
      return singleRow(route, attempt)
    }
    if (url.pathname.endsWith('/mistake_vault') && request.method() === 'POST') {
      expect(request.postDataJSON().source_attempt_id).toBe(attempt?.id)
      if (!rejectedMistakeId) {
        rejectedMistakeId = request.postDataJSON().id
        return route.fulfill({ status: 403, json: { code: '42501', message: 'Denied' } })
      }
      expect(request.postDataJSON().id).toBe(rejectedMistakeId)
      expect(request.postDataJSON().user_id).toBe(attempt?.user_id)
      mistake = { ...request.postDataJSON(), created_at: new Date().toISOString() }
      writes.push('mistake')
    }
    return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
  })
  await page.goto('exam?compose=')
  const form = page.getByRole('form', { name: 'Soạn đề ôn tập' })
  await form.getByLabel('Tên đề').fill('Đề Cloud')
  await form.getByLabel('Câu hỏi', { exact: true }).fill(questions[0])
  await form.getByLabel('Đáp án mẫu', { exact: true }).fill('4')
  await form.getByRole('button', { name: 'Thêm câu hỏi' }).click()
  await form.getByLabel('Câu hỏi', { exact: true }).last().fill(questions[1])
  await form.getByLabel('Đáp án mẫu', { exact: true }).last().fill('6')
  await form.getByRole('button', { name: 'Lưu đề và làm thử' }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu làm bài' })).toBeVisible()
  expect(bankWrites).toEqual(['/rest/v1/rpc/create_study_exam'])
  await page.reload()
  await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
  await expect(page.getByText(questions[0], { exact: true })).toBeVisible()
  await page.getByLabel('Đáp án', { exact: true }).fill('5')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  disconnected = true
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByLabel('Đáp án', { exact: true })).toHaveValue('5')
  await page.getByRole('button', { name: 'Câu sau' }).click()
  await expect(page.getByText(questions[1], { exact: true })).toBeVisible()
  await page.getByLabel('Đáp án', { exact: true }).fill('6')
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await expect(page.getByText(/Đúng 1 trên 2 câu/)).toBeVisible()
  const resultUrl = page.url()
  const id = new URL(resultUrl).pathname.split('/').at(-1)
  await page.reload()
  await expect(page.getByText(/Đúng 1 trên 2 câu/)).toBeVisible()
  await page.getByRole('link', { name: 'Sổ lỗi sai' }).last().click()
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
  await expect(reopened.getByText(/Đúng 1 trên 2 câu/)).toBeVisible()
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
      const filter = url.searchParams.get('id')
      if (url.pathname.endsWith('/exam_attempts') && (!filter || filter === `eq.${id}`)) {
        return singleRow(route, attempt)
      }
      if (url.pathname.endsWith('/mistake_vault')) return singleRow(route, mistake)
      return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
    })
    const examUrl = new URL('../', resultUrl)
    await second.goto(examUrl.href)
    const history = second.getByRole('link', { name: /Đề Cloud/ })
    await expect(history).toHaveCount(1)
    await history.click()
    await expect(second).toHaveURL(new URL(`attempts/${id}`, examUrl).href)
    await expect(second.getByText(/Đúng 1 trên 2 câu/)).toBeVisible()
    await second.getByRole('button', { name: 'Mở menu' }).click()
    await second.getByRole('link', { name: 'Sổ lỗi sai', exact: true }).click()
    const wrongAnswer = second.getByRole('button', { name: /Hai cộng hai bằng mấy.*từ bài thi thử/ })
    await expect(wrongAnswer).toHaveCount(1)
    await wrongAnswer.click()
    await expect(second.getByText('Trả lời: 5')).toBeVisible()
    await second.goto(new URL('../report', examUrl).href)
    await second.getByLabel('Khoảng thời gian').selectOption({ label: 'Từ trước tới nay' })
    const report = second.getByRole('article', { name: 'Báo cáo học kỳ' })
    await expect(report).toContainText('Làm 1 đề thi thử, trung bình 5 điểm.')
    await expect(report).toContainText('Ghi lại 1 lỗi sai, chưa sửa lỗi nào.')
  } finally {
    await second.close()
  }
})
