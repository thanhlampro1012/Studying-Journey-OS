/** Luồng nhà tuyển dụng: vào Demo không cần tài khoản -> đi hết Tour 30 giây. */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('vào Demo, dữ liệu mẫu hiện ngay và đi hết Recruiter Tour', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await enterDemo(page, { tour: true })
  await expect(page.getByText('Mạng máy tính').first()).toBeVisible()

  // Tờ giấy nhớ mở đầu chỉ là một mẩu nhỏ, bấm mới mở ra
  const note = page.getByRole('button', { name: /Đi một vòng 30 giây/ })
  await expect(note).toContainText('0/4')
  await note.click()
  const tour = page.getByRole('region', { name: 'Đi một vòng 30 giây' })
  const done = tour.getByRole('listitem').filter({ hasText: 'đã xong' })
  await expect(done).toHaveCount(0)

  // Bước 1: tự gõ Ctrl+K, tìm KHÔNG dấu vẫn ra môn có dấu
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog').getByRole('combobox').fill('mang may tinh')
  await expect(page.getByRole('dialog').getByRole('option').first()).toContainText('Mạng máy tính')
  await page.keyboard.press('Escape')
  await expect(done).toHaveCount(1)

  // Bước 2–4: dùng nút "làm giúp" của tour
  await tour.getByRole('button', { name: 'Bật tiếng giúp mình' }).click()
  await expect(page.getByRole('button', { name: 'Tắt âm thanh nền' })).toHaveAttribute('aria-pressed', 'true')
  await expect(done).toHaveCount(2)

  await tour.getByRole('button', { name: 'Mở ghi chú OSPF' }).click()
  await expect(page).toHaveURL(/\/reader/)
  // Ghi chú OSPF được mở (tiêu đề nằm trong ô chọn + ô nhập, nên kiểm tra nội dung)
  await expect(page.getByText(/Giao thức định tuyến/)).toBeVisible()
  await expect(done).toHaveCount(3)

  await tour.getByRole('button', { name: 'Mở sơ đồ' }).click()
  await expect(page).toHaveURL(/\/graph/)
  await expect(tour).toContainText(/Bạn làm hết \d+ giây/)

  // Trạng thái tour được lưu (localStorage + Zod): tải lại vẫn thấy đã xong
  await page.reload()
  await expect(note).toContainText('4/4')

  expect(errors).toEqual([])
})
