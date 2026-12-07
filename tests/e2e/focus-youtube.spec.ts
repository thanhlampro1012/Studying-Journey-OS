/**
 * Nhạc YouTube theo lựa chọn người dùng: thêm link playlist, bấm phát -> trình phát nổi xuất hiện,
 * chuyển trang vẫn còn (nằm ngoài Router); đổi về "mưa · sóng não" thì trình phát biến mất.
 * Mạng tới YouTube bị chặn bằng trang giả -> test không phụ thuộc Internet.
 */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

const LIST = 'PLOzDu-MXXLliO9fBNZOQTBDddoA3FzZUo'

test('chọn nhạc YouTube, chuyển trang không tắt; đổi nguồn về bộ trộn', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>yt</title>' }))
  await enterDemo(page)

  await page.getByRole('link', { name: 'Focus Studio', exact: true }).click()
  await page.getByRole('radio', { name: 'Nhạc YouTube' }).click()
  await page.getByLabel('Thêm video / playlist').fill(`https://www.youtube.com/playlist?list=${LIST}`)
  await page.getByLabel('Tên hiển thị (không bắt buộc)').fill('Nhạc học bài')
  await page.getByRole('button', { name: 'Thêm', exact: true }).click()

  const library = page.getByRole('list', { name: 'Danh sách nhạc YouTube' })
  await library.getByRole('button', { name: /^Nhạc học bài/ }).click()

  const player = page.getByRole('complementary', { name: 'Trình phát YouTube' })
  await expect(player.locator('iframe')).toHaveAttribute('src', new RegExp(`youtube-nocookie\\.com/embed/videoseries\\?.*list=${LIST}`))
  const dock = page.getByRole('contentinfo', { name: 'Focus Dock' })
  await expect(dock.getByRole('button', { name: 'Tắt âm thanh tập trung' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('link', { name: 'Thống kê', exact: true }).click()
  await expect(page).toHaveURL(/\/analytics/)
  await expect(player).toBeVisible()

  // Link sai -> báo lỗi rõ ràng, không thêm
  await page.getByRole('link', { name: 'Focus Studio', exact: true }).click()
  await page.getByLabel('Thêm video / playlist').fill('https://vimeo.com/123')
  await page.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Không đọc được link')

  await page.getByRole('radio', { name: 'Mưa · sóng não · noise' }).click()
  await expect(player).toBeHidden()
  await page.getByRole('button', { name: 'Tiếng mưa' }).click()
  await expect(page.getByRole('button', { name: 'Tiếng mưa' })).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})
