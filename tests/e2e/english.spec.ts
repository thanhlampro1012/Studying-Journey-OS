/**
 * Trang Tiếng Anh: thống kê đọc từ dữ liệu LinhLam (localStorage), nhúng app từ vựng, Ctrl+K mở thẳng
 * Phòng luyện IELTS, bong bóng Hỏi Claude soạn đúng link claude.ai. Không có request thật nào ra mạng:
 * app LinhLam được thay bằng trang giả qua page.route.
 */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

const DAY = 86_400_000

test('Tiếng Anh: thống kê từ vựng, nhúng app, Ctrl+K vào IELTS, Hỏi Claude', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('https://thanhlampro1012.github.io/LinhLamEnglish/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>LinhLam giả</title><p id="w">serendipity</p>' }),
  )
  // Dữ liệu LinhLam mẫu: 2 từ đến hạn, 1 chưa đến hạn; hôm nay ôn 6 lượt
  await page.addInitScript((day) => {
    const now = Date.now()
    const d = new Date()
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem(
      'linhlam_vocab_v5',
      JSON.stringify({
        v: 5,
        progress: { a: [1, now - day, 2, 1, 1, now - day], b: [2, now - 1000, 1, 1, 0, now - day], c: [3, now + day, 3, 3, 0, now - day] },
        mine: [],
        dailyDev: { dev: { [key]: { r: 6, ok: 5, bad: 1, nw: 2 } } },
      }),
    )
    // Ghi lại link mở tab mới thay vì mở thật
    const w = window as unknown as { openedUrls: string[] }
    w.openedUrls = []
    window.open = (url?: string | URL) => {
      w.openedUrls.push(String(url))
      return null
    }
  }, DAY)

  await enterDemo(page)
  // Badge số từ đến hạn trên thanh bên
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  await expect(nav.getByLabel('2 từ vựng đến hạn')).toBeVisible()
  await nav.getByRole('link', { name: /Tiếng Anh/ }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Tiếng Anh' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Ôn 2 từ đến hạn' })).toBeVisible()

  // Nút "Ôn" mở tab Từ vựng, iframe nạp app LinhLam (trang giả)
  await page.getByRole('button', { name: 'Ôn 2 từ đến hạn' }).click()
  await expect(page).toHaveURL(/\/english\?tab=vocab$/)
  await expect(page.frameLocator('iframe[title="LinhLamEnglish · Từ vựng"]').locator('#w')).toHaveText('serendipity')

  // Hỏi Claude (trong test iframe khác origin với StudyOS nên không đọc được đoạn bôi đen bên trong: bỏ qua, không lỗi)
  await page.getByRole('button', { name: 'Hỏi Claude' }).click()
  const dialog = page.getByRole('dialog', { name: 'Hỏi Claude' })
  await expect(dialog.getByLabel('Câu hỏi của bạn')).toBeFocused()
  await dialog.getByRole('button', { name: /Phân biệt các từ dễ nhầm/ }).click()
  await dialog.getByRole('button', { name: /Chép & mở Claude/ }).click()
  const opened = await page.evaluate(() => (window as unknown as { openedUrls: string[] }).openedUrls)
  expect(opened).toHaveLength(1)
  expect(opened[0]).toMatch(/^https:\/\/claude\.ai\/new\?q=/)
  expect(decodeURIComponent(opened[0]?.split('q=')[1] ?? '')).toContain('LinhLamEnglish')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Hỏi Claude' })).toBeFocused()

  // Ctrl+K -> Phòng luyện IELTS (chưa có bản host: hiện nút mở bản trên claude.ai)
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox').fill('ielts')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/english\?tab=ielts$/)
  await expect(page.getByRole('link', { name: 'Mở Phòng luyện IELTS' })).toHaveAttribute('href', /claude\.ai\/artifact\//)

  // Phím mũi tên chuyển tab (WAI-ARIA Tabs)
  await page.getByRole('tab', { name: 'Phòng luyện IELTS' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Tổng quan' })).toBeFocused()
  await expect(page).toHaveURL(/\/english$/)

  expect(errors).toEqual([])
})
