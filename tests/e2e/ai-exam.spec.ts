import { expect, test, type Page } from '@playwright/test'
import type { ExamQuestion } from '../../src/types/exam'
import { cloudSession, mockHost } from './helpers'

const okResult = {
  status: 'ok', title: 'Đề AI mạng máy tính', timeLimitMinutes: 20, notes: '', missing: [],
  questions: [
    { chapterTag: 'Tầng mạng', questionType: 'single_choice', promptMd: 'Giao thức nào định tuyến gói tin?', options: ['HTTP', 'IP', 'TCP', 'DNS'], correctIndexes: [1], correctTexts: [], explanationMd: 'IP ở tầng mạng.', difficulty: 2 },
    { chapterTag: 'Chia mạng con', questionType: 'short_answer', promptMd: 'Mặt nạ của /24?', options: [], correctIndexes: [], correctTexts: ['255.255.255.0'], explanationMd: '', difficulty: 2 },
  ],
}
const missingResult = { status: 'missing', missing: [{ requirement: 'Chương 5 - Bảo mật', detail: 'Cần slide chương 5' }], questions: [], title: '', timeLimitMinutes: 20, notes: '' }

async function openPersonalExam(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Mở vở mới' }).click()
  await page.getByRole('link', { name: 'Thi thử', exact: true }).first().click()
  await page.getByRole('button', { name: 'Nhờ Claude ra đề' }).click()
  return page.getByRole('dialog', { name: 'Nhờ Claude ra đề' })
}

test('sổ cá nhân: chép–dán claude.ai, báo thiếu tài liệu, tạo với phần đang có rồi mở trình sửa đề', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const dialog = await openPersonalExam(page)
  await expect(dialog.getByText(/nên thêm ít nhất một tệp/)).toBeVisible()

  await dialog.getByLabel('Đề cần có những gì?').fill('Đề 20 phút: 1 trắc nghiệm tầng mạng, 1 câu chia mạng con, 1 câu bảo mật chương 5')
  await dialog.getByLabel('Thêm tài liệu từ máy').setInputFiles({ name: 'mang-may-tinh.md', mimeType: 'text/markdown', buffer: Buffer.from('# Tầng mạng\nIP định tuyến gói tin.') })
  await expect(dialog.getByRole('checkbox', { name: 'mang-may-tinh.md' })).toBeChecked()

  // Ở sổ cá nhân không gọi server: luôn là cách chép–dán
  const popup = context.waitForEvent('page')
  await dialog.getByRole('button', { name: 'Chép và mở claude.ai' }).click()
  await (await popup).close()
  const prompt = await page.evaluate(() => navigator.clipboard.readText())
  expect(prompt).toContain('1 câu bảo mật chương 5')
  expect(prompt).toContain('mang-may-tinh.md')

  const answer = dialog.getByLabel('Chép cả khối trả lời của Claude, dán vào đây')
  await answer.fill('Kết quả:\n```json\n' + JSON.stringify(missingResult) + '\n```')
  await dialog.getByRole('button', { name: 'Kiểm tra và lưu đề' }).click()
  const missing = dialog.getByRole('alert', { name: 'Tài liệu còn thiếu' })
  await expect(missing.getByText('Chương 5 - Bảo mật')).toBeVisible()

  await missing.getByRole('button', { name: 'Vẫn ra đề từ phần đang có' }).click()
  await dialog.getByRole('button', { name: 'Chép và mở claude.ai' }).click()
  await (await context.waitForEvent('page')).close()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')

  await answer.fill(JSON.stringify(okResult))
  await dialog.getByRole('button', { name: 'Kiểm tra và lưu đề' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(/^Đã có đề/)).toBeVisible()
  const form = page.getByRole('form', { name: 'Soạn đề ôn tập' })
  await expect(form.getByLabel('Tên đề')).toHaveValue('Đề AI mạng máy tính')
})

test('JSON dán sai cấu trúc thì báo lỗi, không lưu đề', async ({ page }) => {
  const dialog = await openPersonalExam(page)
  await dialog.getByLabel('Đề cần có những gì?').fill('10 câu trắc nghiệm')
  await dialog.getByLabel('Thêm tài liệu từ máy').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('nội dung') })
  await dialog.getByLabel('Chép cả khối trả lời của Claude, dán vào đây').fill('{"status":"xong"}')
  await dialog.getByRole('button', { name: 'Kiểm tra và lưu đề' }).click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'không đúng định dạng đề' })).toBeVisible()
  await expect(dialog).toBeVisible()
})

test.describe('Cloud Mode qua Edge Function', () => {
  test.use({ serviceWorkers: 'block' })

  async function openCloudExam(page: Page, automatic: boolean) {
    await cloudSession(page)

    const generateCalls: { instructions: string; documents: { name: string; kind: string; data: string }[] }[] = []
    let questions: Record<string, unknown>[] = []
    await page.route(mockHost + '/**', async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.pathname.endsWith('/exam-generator')) {
        const body = req.postDataJSON()
        if (body.action === 'status') return route.fulfill({ json: { enabled: automatic, remaining: 3, limit: 10 } })
        generateCalls.push(body)
        return route.fulfill({ json: { result: generateCalls.length === 1 ? missingResult : okResult, remaining: 3 - generateCalls.length } })
      }
      const creating = url.pathname.endsWith('/rpc/create_study_exam') && req.method() === 'POST'
      if (creating) {
        const bank = req.postDataJSON().p_bank
        expect(bank.sourceType).toBe('imported_deck')
        questions = bank.questions.map((q: ExamQuestion, i: number) => ({
          id: `q${i}`, chapter_tag: q.chapterTag, question_type: q.questionType, prompt_md: q.promptMd,
          options_json: q.options, correct_answer_json: q.correctAnswer, explanation_md: q.explanationMd,
          difficulty: q.difficulty, created_at: new Date(Date.UTC(2026, 11, 1, 0, 0, i)).toISOString(),
        }))
      }
      const bankRow = { id: 'bank-ai-1', subject_id: null, title: okResult.title, description: null, time_limit_minutes: 20, source_type: 'imported_deck', created_at: new Date().toISOString(), exam_questions: questions }
      if (creating) return route.fulfill({ json: bankRow })
      if (url.pathname.endsWith('/exam_banks') && questions.length) return route.fulfill({ json: [bankRow] })
      return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
    })

    await page.goto('exam')
    await page.getByRole('button', { name: 'Nhờ Claude ra đề' }).click()
    const dialog = page.getByRole('dialog', { name: 'Nhờ Claude ra đề' })
    await dialog.getByLabel('Đề cần có những gì?').fill('2 câu tầng mạng + 1 câu bảo mật chương 5')
    await dialog.getByLabel('Thêm tài liệu từ máy').setInputFiles({ name: 'slide.md', mimeType: 'text/markdown', buffer: Buffer.from('# Tầng mạng\nIP định tuyến.') })
    const expectSaved = async () => {
      await expect(dialog).toBeHidden()
      expect(questions).toHaveLength(2)
      await expect(page.getByRole('form', { name: 'Soạn đề ôn tập' }).getByLabel('Tên đề')).toHaveValue('Đề AI mạng máy tính')
    }
    return { dialog, generateCalls, expectSaved }
  }

  test('chưa bật API, dán JSON và lưu đề lên Cloud', async ({ page }) => {
    const { dialog, generateCalls, expectSaved } = await openCloudExam(page, false)
    await expect(dialog.getByRole('button', { name: 'Ra đề', exact: true })).toHaveCount(0)
    await dialog.getByLabel('Chép cả khối trả lời của Claude, dán vào đây').fill(JSON.stringify(okResult))
    await dialog.getByRole('button', { name: 'Kiểm tra và lưu đề' }).click()
    await expectSaved()
    expect(generateCalls).toHaveLength(0)
  })

  test('server báo thiếu tài liệu, bấm "Vẫn tạo" gọi lại với cờ force rồi lưu đề', async ({ page }) => {
    const { dialog, generateCalls, expectSaved } = await openCloudExam(page, true)
    await expect(dialog.getByText('Hôm nay còn 3 lượt')).toBeVisible()
    await dialog.getByRole('button', { name: 'Ra đề', exact: true }).click()
    await expect(dialog.getByRole('alert', { name: 'Tài liệu còn thiếu' }).getByText('Chương 5 - Bảo mật')).toBeVisible()
    expect(generateCalls[0]?.documents).toEqual([{ name: 'slide.md', kind: 'text', mediaType: 'text/plain', data: '# Tầng mạng\nIP định tuyến.' }])
    expect(generateCalls[0]?.instructions).not.toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')
    await dialog.getByRole('button', { name: 'Vẫn ra đề từ phần đang có' }).click()
    await expectSaved()
    expect(generateCalls[1]?.instructions).toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')
  })
})
