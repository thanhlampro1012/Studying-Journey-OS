/** Luồng nhà tuyển dụng: vào Demo không cần tài khoản -> đi hết Tour 30 giây. */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('vào Demo, dữ liệu mẫu hiện ngay và đi hết Recruiter Tour', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await enterDemo(page, { tour: true })
  await expect(page.getByText('Mạng máy tính').first()).toBeVisible()

  const tour = page.getByRole('region', { name: /Tour 30 giây/ })
  await expect(tour).toContainText('0/4')

  // Bước 1: tự gõ Ctrl+K, tìm KHÔNG dấu vẫn ra môn có dấu
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox').fill('mang may tinh')
  await expect(page.getByRole('option').first()).toContainText('Mạng máy tính')
  await page.keyboard.press('Escape')
  await expect(tour).toContainText('1/4')

  // Bước 2–4: dùng nút "làm giúp" của tour
  await tour.getByRole('button', { name: 'Bật âm thanh giúp tôi' }).click()
  await expect(page.getByRole('button', { name: 'Tắt âm thanh tập trung' })).toHaveAttribute('aria-pressed', 'true')
  await expect(tour).toContainText('2/4')

  await tour.getByRole('button', { name: 'Mở ghi chú OSPF' }).click()
  await expect(page).toHaveURL(/\/reader/)
  // Ghi chú OSPF được mở (tiêu đề nằm trong ô chọn + ô nhập, nên kiểm tra nội dung)
  await expect(page.getByText(/Giao thức định tuyến/)).toBeVisible()
  await expect(tour).toContainText('3/4')

  await tour.getByRole('button', { name: 'Mở Đồ thị tri thức' }).click()
  await expect(page).toHaveURL(/\/graph/)
  await expect(tour).toContainText(/Xong cả 4 điểm nhấn trong \d+ giây/)

  // Trạng thái tour được lưu (localStorage + Zod): tải lại vẫn thấy đã xong
  await page.reload()
  await expect(page.getByRole('region', { name: /Tour 30 giây/ })).toContainText('4/4')

  expect(errors).toEqual([])
})
