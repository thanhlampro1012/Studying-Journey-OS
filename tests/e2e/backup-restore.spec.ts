/**
 * Sao lưu / khôi phục (Guest Mode): tải file .json -> sửa dữ liệu -> khôi phục -> quay về đúng trạng thái lúc sao lưu.
 */
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('sao lưu ra JSON rồi khôi phục: dữ liệu thêm sau đó biến mất, dữ liệu cũ còn nguyên', async ({ page }) => {
  await enterDemo(page)

  await page.getByRole('button', { name: 'Sao lưu', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Sao lưu dữ liệu' })
  const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Tải file .json' }).click()])
  expect(download.suggestedFilename()).toMatch(/\.json$/)
  const file = await download.path()
  const backup = JSON.parse(readFileSync(file, 'utf8')) as { data: { subjects: unknown[] } }
  expect(backup.data.subjects.length).toBeGreaterThan(0)
  await dialog.getByRole('button', { name: 'Đóng' }).click()

  // Thêm một môn SAU khi sao lưu
  await page.getByRole('button', { name: 'Thêm môn' }).click()
  await page.getByRole('dialog').getByPlaceholder('VD: Hệ điều hành').fill('Môn tạm sau sao lưu')
  await page.getByRole('dialog').getByPlaceholder('CS300').fill('TMP101')
  await page.getByRole('dialog').getByRole('button', { name: 'Thêm môn' }).click()
  await expect(page.getByRole('heading', { name: 'Môn tạm sau sao lưu' })).toBeVisible()

  // Khôi phục: xem trước rồi mới xác nhận
  await page.getByRole('button', { name: 'Sao lưu', exact: true }).click()
  await dialog.getByLabel('Chọn file sao lưu').setInputFiles(file)
  await expect(dialog.getByText(/Bản sao lưu ngày/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Thay thế dữ liệu hiện tại' }).click()
  await expect(dialog.getByRole('status')).toBeVisible()
  await dialog.getByRole('button', { name: 'Đóng' }).click()

  await expect(page.getByRole('heading', { name: 'Môn tạm sau sao lưu' })).toHaveCount(0)
  await expect(page.getByText('Mạng máy tính').first()).toBeVisible()

  // File hỏng -> báo lỗi, không đụng dữ liệu
  await page.getByRole('button', { name: 'Sao lưu', exact: true }).click()
  await dialog.getByLabel('Chọn file sao lưu').setInputFiles({ name: 'hong.json', mimeType: 'application/json', buffer: Buffer.from('{"khong":"dung"}') })
  await expect(dialog.getByRole('alert')).toBeVisible()
})
