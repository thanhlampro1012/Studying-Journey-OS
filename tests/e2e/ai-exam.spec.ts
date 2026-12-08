import { expect, test, type Page } from '@playwright/test'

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
  await page.getByRole('button', { name: 'Bắt đầu với môn của tôi' }).click()
  await page.getByRole('link', { name: 'Thi thử', exact: true }).first().click()
  await page.getByRole('button', { name: 'Tạo đề bằng AI' }).click()
  return page.getByRole('dialog', { name: 'Tạo đề bằng AI' })
}

test('sổ cá nhân: chép–dán claude.ai, báo thiếu tài liệu, tạo với phần đang có rồi mở trình sửa đề', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const dialog = await openPersonalExam(page)
  await expect(dialog.getByText('Hãy mô tả form đề')).toBeVisible()

  await dialog.getByLabel('Mô tả form đề').fill('Đề 20 phút: 1 trắc nghiệm tầng mạng, 1 câu chia mạng con, 1 câu bảo mật chương 5')
  await dialog.getByLabel('Thêm tài liệu từ máy').setInputFiles({ name: 'mang-may-tinh.md', mimeType: 'text/markdown', buffer: Buffer.from('# Tầng mạng\nIP định tuyến gói tin.') })
  await expect(dialog.getByRole('checkbox', { name: 'mang-may-tinh.md' })).toBeChecked()

  // Ở sổ cá nhân không gọi server: luôn là cách chép–dán
  const popup = context.waitForEvent('page')
  await dialog.getByRole('button', { name: /Chép prompt & mở claude\.ai/ }).click()
  await (await popup).close()
  const prompt = await page.evaluate(() => navigator.clipboard.readText())
  expect(prompt).toContain('1 câu bảo mật chương 5')
  expect(prompt).toContain('mang-may-tinh.md')

  const answer = dialog.getByLabel('Câu trả lời JSON của Claude')
  await answer.fill('Kết quả:\n```json\n' + JSON.stringify(missingResult) + '\n```')
  await dialog.getByRole('button', { name: 'Kiểm tra & lưu đề' }).click()
  const missing = dialog.getByRole('alert', { name: 'Tài liệu còn thiếu' })
  await expect(missing.getByText('Chương 5 - Bảo mật')).toBeVisible()

  await missing.getByRole('button', { name: 'Vẫn tạo với phần đang có' }).click()
  await dialog.getByRole('button', { name: /Chép prompt & mở claude\.ai/ }).click()
  await (await context.waitForEvent('page')).close()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')

  await answer.fill(JSON.stringify(okResult))
  await dialog.getByRole('button', { name: 'Kiểm tra & lưu đề' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Đã tạo đề bằng AI')).toBeVisible()
  const form = page.getByRole('form', { name: 'Soạn đề ôn tập' })
  await expect(form.getByLabel('Tên đề')).toHaveValue('Đề AI mạng máy tính')
})

test('JSON dán sai cấu trúc thì báo lỗi, không lưu đề', async ({ page }) => {
  const dialog = await openPersonalExam(page)
  await dialog.getByLabel('Mô tả form đề').fill('10 câu trắc nghiệm')
  await dialog.getByLabel('Thêm tài liệu từ máy').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('nội dung') })
  await dialog.getByLabel('Câu trả lời JSON của Claude').fill('{"status":"xong"}')
  await dialog.getByRole('button', { name: 'Kiểm tra & lưu đề' }).click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'không đúng định dạng đề' })).toBeVisible()
  await expect(dialog).toBeVisible()
})

test.describe('Cloud Mode qua Edge Function', () => {
  test.use({ serviceWorkers: 'block' })

  test('server báo thiếu tài liệu, bấm "Vẫn tạo" gọi lại với cờ force rồi lưu đề', async ({ page }) => {
    const userId = '01010101-0101-4101-8101-010101010101'
    const expires = Math.floor(Date.now() / 1000) + 3600
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const jwt = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: userId, exp: expires, role: 'authenticated' }), 'dGVzdA'].join('.')
    await page.addInitScript((f) => {
      localStorage.setItem('studyos.dataMode', 'cloud')
      localStorage.setItem('sb-studyos-e2e-auth-token', JSON.stringify({
        access_token: f.jwt, refresh_token: 'test-only', expires_at: f.expires, expires_in: 3600, token_type: 'bearer',
        user: { id: f.userId, aud: 'authenticated', email: 'student@example.test', app_metadata: {}, user_metadata: {} },
      }))
    }, { jwt, expires, userId })

    const generateCalls: { instructions: string; documents: { name: string; kind: string; data: string }[] }[] = []
    let questions: Record<string, unknown>[] = []
    await page.route('https://studyos-e2e.invalid/**', async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.pathname.endsWith('/exam-generator')) {
        const body = req.postDataJSON()
        if (body.action === 'status') return route.fulfill({ json: { enabled: true, remaining: 3, limit: 10 } })
        generateCalls.push(body)
        return route.fulfill({ json: { result: generateCalls.length === 1 ? missingResult : okResult, remaining: 3 - generateCalls.length } })
      }
      if (url.pathname.endsWith('/exam_banks') && req.method() === 'POST') return route.fulfill({ json: { id: 'bank-ai-1' } })
      if (url.pathname.endsWith('/exam_questions') && req.method() === 'POST') {
        questions = (req.postDataJSON() as Record<string, unknown>[]).map((q, i) => ({ ...q, id: `q${i}` }))
        return route.fulfill({ status: 201, body: '' })
      }
      const bankRow = { id: 'bank-ai-1', subject_id: null, title: okResult.title, description: null, time_limit_minutes: 20, source_type: 'imported_deck', created_at: new Date().toISOString(), exam_questions: questions }
      if (url.pathname.endsWith('/exam_banks') && url.searchParams.get('id') === 'eq.bank-ai-1') return route.fulfill({ json: bankRow })
      if (url.pathname.endsWith('/exam_banks') && questions.length) return route.fulfill({ json: [bankRow] })
      return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
    })

    await page.goto('exam')
    await page.getByRole('button', { name: 'Tạo đề bằng AI' }).click()
    const dialog = page.getByRole('dialog', { name: 'Tạo đề bằng AI' })
    await dialog.getByLabel('Mô tả form đề').fill('2 câu tầng mạng + 1 câu bảo mật chương 5')
    await dialog.getByLabel('Thêm tài liệu từ máy').setInputFiles({ name: 'slide.md', mimeType: 'text/markdown', buffer: Buffer.from('# Tầng mạng\nIP định tuyến.') })
    await expect(dialog.getByText('Còn 3 lượt hôm nay')).toBeVisible()

    await dialog.getByRole('button', { name: 'Tạo đề bằng Claude' }).click()
    await expect(dialog.getByRole('alert', { name: 'Tài liệu còn thiếu' }).getByText('Chương 5 - Bảo mật')).toBeVisible()
    expect(generateCalls[0]?.documents).toEqual([{ name: 'slide.md', kind: 'text', mediaType: 'text/plain', data: '# Tầng mạng\nIP định tuyến.' }])
    expect(generateCalls[0]?.instructions).not.toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')

    await dialog.getByRole('button', { name: 'Vẫn tạo với phần đang có' }).click()
    await expect(dialog).toBeHidden()
    expect(generateCalls[1]?.instructions).toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')
    expect(questions).toHaveLength(2)
    await expect(page.getByRole('form', { name: 'Soạn đề ôn tập' }).getByLabel('Tên đề')).toHaveValue('Đề AI mạng máy tính')
  })
})
