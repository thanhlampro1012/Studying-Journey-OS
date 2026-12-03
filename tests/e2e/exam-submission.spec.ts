/** Luồng thi thử: làm đề, cố tình sai 1 câu, nộp bài -> câu sai tự vào Kho lỗi sai. */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('nộp bài thi thử, câu sai tự động vào Kho lỗi sai', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await enterDemo(page)

  // Trước khi thi: Kho lỗi sai chưa có câu chia mạng con này
  await page.getByRole('link', { name: 'Kho lỗi sai' }).click()
  await expect(page.getByRole('heading', { name: /Kho lỗi sai/ })).toBeVisible()
  await expect(page.getByText('192.168.10.0/24')).toHaveCount(0)

  await page.getByRole('link', { name: 'Thi thử' }).click()
  await page.getByRole('link', { name: 'Thi thường' }).first().click()
  await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()

  // Câu 1: cần 50 host -> đúng là /26; cố tình chọn /25
  await expect(page.getByText('50 host').first()).toBeVisible()
  await page.getByRole('radio', { name: /\/25/ }).click()
  await expect(page.getByRole('radio', { name: /\/25/ })).toHaveAttribute('aria-checked', 'true')

  // Còn câu bỏ trống -> app hỏi xác nhận; đồng ý nộp
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Nộp bài' }).click()

  // Câu tự luận: bỏ trống -> app tự chấm sẵn "Chưa đúng", nút "Đúng" bị khóa
  await expect(page.getByRole('heading', { name: 'Tự chấm câu tự luận' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Chưa đúng' }).first()).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: 'Đúng', exact: true }).first()).toBeDisabled()
  await page.getByRole('button', { name: 'Xem kết quả' }).click()

  await expect(page).toHaveURL(/\/exam\/attempts\//)
  await expect(page.getByText(/Đúng 0\/8/)).toBeVisible()
  await expect(page.getByText(/câu sai đã vào/)).toBeVisible()

  await page.getByRole('link', { name: 'Kho lỗi sai' }).last().click()
  await expect(page).toHaveURL(/\/mistakes/)
  await expect(page.getByText('192.168.10.0/24').first()).toBeVisible()

  expect(errors).toEqual([])
})
