import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { makeZip } from '../fixtures/makeZip'
import { enterDemo } from './helpers'

test('đồ án không có chương, đầu việc xuất hiện trong Hôm nay và khôi phục khi tải lại', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Mở vở mới' }).click()
  await page.getByRole('button', { name: 'Điền kỹ từng môn' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tên môn học').fill('Đồ án thiết kế')
  await dialog.getByLabel('Tổng số chương').fill('')
  await dialog.getByRole('button', { name: 'Thêm môn' }).click()
  await expect(page.getByRole('heading', { name: 'Đồ án thiết kế' })).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await page.getByText('Đầu việc: chưa có').click()
  await page.getByLabel('Tên việc').fill('Nộp bản phác thảo')
  await page.getByLabel('Hạn nộp').fill('2025-01-01')
  await page.getByRole('button', { name: 'Thêm việc' }).click()
  const today = page.getByRole('region', { name: 'Hôm nay' })
  const done = today.getByRole('checkbox', { name: /Nộp bản phác thảo/ })
  await expect(done).toBeVisible()
  await page.reload()
  // Đánh dấu ngay trên trang Hôm nay: còn gạch ngang tại chỗ để lỡ tay thì bỏ dấu, tải lại mới biến mất
  await done.click()
  await expect(done).toBeChecked()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Đồ án thiết kế' })).toBeVisible()
  await expect(done).toHaveCount(0)
})

test('sửa bộ đề đã lưu, khôi phục nháp và chấm đáp án tương đương', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Mở vở mới' }).click()
  await page.getByRole('link', { name: 'Thi thử', exact: true }).first().click()
  await page.getByRole('button', { name: 'Soạn đề ôn tập' }).click()
  const form = page.getByRole('form', { name: 'Soạn đề ôn tập' })
  await form.getByLabel('Tên đề').fill('Ôn tập ngôn ngữ')
  await form.getByLabel('Câu hỏi', { exact: true }).fill('Dịch từ university')
  await form.getByLabel('Đáp án mẫu').fill('đại học')
  await form.getByRole('button', { name: 'Đóng' }).click()
  await page.getByRole('button', { name: 'Soạn đề ôn tập' }).click()
  await expect(form.getByLabel('Đáp án mẫu')).toHaveValue('đại học')
  await form.getByRole('button', { name: 'Lưu đề và làm thử' }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu làm bài' })).toBeVisible()
  await page.goto('exam')
  await page.getByLabel(/^Việc khác với đề/).click()
  await page.getByRole('button', { name: 'Sửa đề' }).click()
  await form.getByLabel('Đáp án mẫu').fill('đại học\ntrường đại học')
  await page.reload()
  await expect(form.getByLabel('Đáp án mẫu')).toHaveValue('đại học\ntrường đại học')
  await form.getByRole('button', { name: 'Lưu đề và làm thử' }).click()
  await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
  await page.getByRole('textbox', { name: 'Đáp án' }).fill('trường đại học')
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await expect(page.getByText(/Đúng 1 trên 1 câu/)).toBeVisible()
})

test('tạo, đọc và tải PDF tiếng Việt nhiều trang, Word và mã nguồn LaTeX', async ({ page, context }) => {
  await enterDemo(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.keyboard.press('Alt+o')
  const panel = page.getByRole('complementary', { name: 'Trình xem file' })
  const body = 'Đề cương kỹ năng đọc hiểu'
  for (const format of ['pdf', 'docx', 'tex']) {
    await panel.getByRole('button', { name: 'Tạo tài liệu' }).click()
    const dialog = page.getByRole('dialog', { name: 'Tạo tài liệu' })
    await dialog.getByLabel('Tiêu đề').fill('Báo cáo học kỳ')
    await dialog.getByLabel('Định dạng').selectOption(format)
    await dialog.getByRole('textbox').last().fill(format === 'pdf' ? Array(65).fill(body).join('\n') : body)
    await dialog.getByRole('button', { name: 'Tạo và mở' }).click()
    await expect(panel.getByRole('heading', { name: 'Báo cáo học kỳ.' + format })).toBeVisible()
    if (format === 'pdf') {
      await expect(panel.locator('.textLayer')).toContainText(body)
      await panel.getByRole('button', { name: 'Trang sau' }).click()
      await expect(panel.getByLabel('Số trang')).toHaveValue('2')
    } else {
      await expect(panel).toContainText(body)
    }
    const [download] = await Promise.all([
      page.waitForEvent('download'), panel.getByRole('button', { name: 'Tải file về máy' }).click(),
    ])
    expect(download.suggestedFilename()).toBe('Báo cáo học kỳ.' + format)
    const bytes = await readFile(await download.path())
    if (format === 'pdf') expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
    if (format === 'docx') expect(bytes.subarray(0, 2).toString()).toBe('PK')
    if (format === 'tex') expect(bytes.toString()).toContain('\\end{document}')
    await panel.getByRole('button', { name: 'Về danh sách file' }).click()
  }
})

test('xem bảng ODS, chương EPUB, tệp trong ZIP và kết quả notebook', async ({ page }) => {
  await enterDemo(page)
  await page.keyboard.press('Alt+o')
  const panel = page.getByRole('complementary', { name: 'Trình xem file' })
  const fixtures: { name: string; content: Record<string, string>; expected: string }[] = [
    { name: 'Bảng.ods', content: { 'content.xml': '<document><body><spreadsheet><table><table-row><table-cell>Vật liệu</table-cell></table-row></table></spreadsheet></body></document>' }, expected: 'Vật liệu' },
    { name: 'Sách.epub', content: {
      'META-INF/container.xml': '<container><rootfile full-path="EPUB/book.opf"/></container>',
      'EPUB/book.opf': '<package><manifest><item id="c" href="chuong.xhtml"/></manifest><spine><itemref idref="c"/></spine></package>',
      'EPUB/chuong.xhtml': '<html><body><p>Phương pháp nghiên cứu</p></body></html>',
    }, expected: 'Phương pháp nghiên cứu' },
    { name: 'Học liệu.zip', content: { 'ghichu.md': '# Ôn tập địa lý' }, expected: 'Ôn tập địa lý' },
  ]
  for (const fixture of fixtures) {
    const buffer = Buffer.from(await makeZip(fixture.content, true))
    await panel.getByLabel('Chọn file để xem').setInputFiles({ name: fixture.name, mimeType: 'application/zip', buffer })
    await expect(panel.getByText(fixture.expected, { exact: true })).toBeVisible()
    await panel.getByRole('button', { name: 'Về danh sách file' }).click()
  }
  const notebook = { cells: [{ cell_type: 'code', source: ['2 + 3'], outputs: [{ data: { 'text/plain': '5' } }] }] }
  await panel.getByLabel('Chọn file để xem').setInputFiles({ name: 'Toán.ipynb', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(notebook)) })
  await expect(panel.getByText('5', { exact: true })).toBeVisible()
})
