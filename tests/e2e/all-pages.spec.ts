/**
 * Kiểm tra hồi quy: đi qua MỌI trang bằng thanh bên -> trang nào cũng mở được, không có lỗi JS.
 * Bắt được các lỗi kiểu "lazy chunk hỏng sau build", "trang crash khi dữ liệu mẫu đổi".
 */
import { expect, test, type Page } from '@playwright/test'
import { enterDemo } from './helpers'

function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  return errors
}

const PAGES: { link: string; url: RegExp; heading: string | RegExp }[] = [
  { link: 'Thời khoá biểu', url: /\/timetable$/, heading: 'Thời khoá biểu' },
  { link: 'Giờ tự học', url: /\/focus$/, heading: 'Giờ tự học' },
  { link: 'Ôn thẻ', url: /\/review$/, heading: 'Ôn thẻ' },
  { link: 'Thi thử', url: /\/exam$/, heading: 'Thi thử' },
  { link: 'Sổ lỗi sai', url: /\/mistakes$/, heading: 'Sổ lỗi sai' },
  { link: 'Thuật toán', url: /\/algo$/, heading: 'Thuật toán' },
  { link: 'Sơ đồ ghi chú', url: /\/graph$/, heading: 'Sơ đồ ghi chú' },
  { link: 'Thống kê', url: /\/analytics$/, heading: 'Thống kê' },
  // trang chủ: có thể không có "/" cuối khi app nằm ở đường dẫn con
  { link: 'Bàn học', url: /(\/|Studying-Journey-OS)$/, heading: /^Thứ .+ ngày \d+ tháng \d+|^Chủ [Nn]hật, ngày/ },
]

test('mọi trang trong thanh bên đều mở được, không lỗi console, không gọi ra ngoài', async ({ page }) => {
  const errors = collectErrors(page)
  // Demo Mode chạy 100% trên máy: không có request nào rời khỏi localhost (không Supabase, không Sentry, không CDN)
  const external: string[] = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.protocol.startsWith('http') && url.hostname !== 'localhost') external.push(r.url())
  })
  await enterDemo(page)
  const nav = page.getByRole('navigation')

  for (const p of PAGES) {
    await nav.getByRole('link', { name: p.link, exact: false }).first().click()
    await expect(page).toHaveURL(p.url)
    await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeVisible()
  }

  // Split Reader (h1 chỉ dành cho trình đọc màn hình): khung chọn tài liệu + vùng PDF hiện (demo không kèm file PDF)
  await nav.getByRole('link', { name: 'Đọc và ghi', exact: true }).click()
  await expect(page).toHaveURL(/\/reader/)
  await expect(page.getByRole('combobox', { name: 'Chọn tài liệu' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Tài liệu', exact: true })).toBeVisible()

  // Báo cáo học kỳ (không có trong thanh bên)
  await page.goto('report')
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo học kỳ' })).toBeVisible()

  // Trang không tồn tại -> thông báo + link về
  await page.goto('khong-co-trang-nay')
  await expect(page.getByText('Không có trang này trong vở.')).toBeVisible()

  expect(errors).toEqual([])
  expect(external).toEqual([])
})

test('Ctrl+K điều hướng được và Giao diện Sáng/Tối được ghi nhớ sau khi tải lại', async ({ page }) => {
  const errors = collectErrors(page)
  await enterDemo(page)

  await page.keyboard.press('Control+k')
  await page.getByRole('dialog').getByRole('combobox').fill('thong ke')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/analytics/)

  const theme = page.getByRole('radiogroup', { name: 'Giao diện' })
  await theme.getByRole('radio', { name: 'Bảng đen' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await theme.getByRole('radio', { name: 'Vở trắng' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).not.toHaveClass(/dark/)

  expect(errors).toEqual([])
})

test('điện thoại (375px): menu trượt chuyển trang được, tự đóng; Esc cũng đóng menu', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 375, height: 800 })
  await enterDemo(page)

  const openMenu = page.getByRole('button', { name: 'Mở menu' })
  await openMenu.click()
  await expect(openMenu).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Thống kê' }).click()
  await expect(page).toHaveURL(/\/analytics$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Đóng menu' })).toBeHidden()

  await openMenu.click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Đóng menu' })).toBeHidden()
  await expect(openMenu).toBeFocused() // focus quay về nút Menu

  // Skip link: tải lại trang, phím Tab đầu tiên dừng ở "Bỏ qua tới nội dung chính"
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Bỏ qua tới nội dung chính' })).toBeFocused()

  expect(errors).toEqual([])
})
