/**
 * Panel xem file kiểu "artifact thanh bên": mở bằng Alt+O, chọn nhiều loại file (Markdown, CSV, Word),
 * xem ngay trong panel; chuyển trang panel vẫn còn; mở cùng file trong Split Reader.
 * File Word được dựng ngay trong test (ZIP nén deflate) -> đi qua Web Worker giải nén thật.
 */
import { expect, test } from '@playwright/test'
import { sampleDocx } from '../fixtures/makeZip'
import { enterDemo } from './helpers'

test('mở Markdown, CSV, Word trong panel bên; chuyển trang vẫn giữ; mở trong Reader', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await enterDemo(page)

  await page.keyboard.press('Alt+o')
  const panel = page.getByRole('complementary', { name: 'Trình xem file' })
  await expect(panel).toBeVisible()

  const docx = Buffer.from(await sampleDocx(true))
  await panel.getByLabel('Chọn file để xem').setInputFiles([
    { name: 'ghi-chu.md', mimeType: 'text/markdown', buffer: Buffer.from('# Ôn tập mạng\n\n- TCP\n- UDP') },
    { name: 'diem.csv', mimeType: 'text/csv', buffer: Buffer.from('Họ tên,Điểm\nAn,8.5\nBình,9') },
    { name: 'bai-giang.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: docx },
  ])

  // File cuối được mở ngay: Word -> tiêu đề, bảng
  await expect(panel.getByRole('heading', { name: 'bai-giang.docx' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Chương 1: Mạng máy tính' })).toBeVisible()
  await expect(panel.getByRole('cell', { name: 'Giao thức' })).toBeVisible()

  // Về danh sách -> mở CSV
  await panel.getByRole('button', { name: 'Về danh sách file' }).click()
  const list = panel.getByRole('list', { name: 'File trên máy' })
  await list.getByRole('button', { name: /diem\.csv/ }).click()
  await expect(panel.getByRole('cell', { name: 'Bình' })).toBeVisible()

  // Chuyển trang: panel nằm ngoài Router -> vẫn mở đúng file
  await page.getByRole('link', { name: 'Focus Studio', exact: true }).click()
  await expect(panel.getByRole('cell', { name: 'Bình' })).toBeVisible()

  // Markdown hiển thị dạng đã render
  await panel.getByRole('button', { name: 'Về danh sách file' }).click()
  await list.getByRole('button', { name: /ghi-chu\.md/ }).click()
  await expect(panel.getByRole('heading', { name: 'Ôn tập mạng' })).toBeVisible()

  // Mở trong Split Reader: cùng file, hiển thị ở khung tài liệu
  await panel.getByRole('link', { name: /Mở trong Split Reader/ }).click()
  await expect(page).toHaveURL(/\/reader\?doc=/)
  await expect(page.getByRole('region', { name: 'Tài liệu', exact: true }).getByRole('heading', { name: 'Ôn tập mạng' })).toBeVisible()

  // Esc đóng panel
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  expect(errors).toEqual([])
})
