/**
 * Focus Dock bất tử: bật đồng hồ + âm thanh, chuyển qua nhiều trang -> đồng hồ KHÔNG reset,
 * âm thanh KHÔNG tắt (state nằm ngoài Router, xem AppShell).
 */
import { expect, test } from '@playwright/test'
import { dockSeconds, enterDemo } from './helpers'

test('chuyển trang không làm ngắt đồng hồ Pomodoro và âm thanh', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await enterDemo(page)

  const dock = page.getByRole('contentinfo', { name: 'Focus Dock' })
  await dock.getByRole('button', { name: 'Bắt đầu' }).click()
  await dock.getByRole('button', { name: 'Bật âm thanh tập trung' }).click()
  await expect(dock.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()

  // Đợi đồng hồ chạy ít nhất 1 giây
  await expect.poll(() => dockSeconds(page)).toBeLessThan(25 * 60)
  let last = await dockSeconds(page)

  for (const [link, url] of [
    ['Split Reader', /\/reader/],
    ['Thi thử', /\/exam/],
    ['Thống kê', /\/analytics/],
    ['Môn học', /(\/|Studying-Journey-OS)$/],
  ] as const) {
    await page.getByRole('link', { name: link, exact: true }).click()
    await expect(page).toHaveURL(url)
    // Vẫn đang chạy, vẫn bật âm thanh, và thời gian chỉ giảm — không bao giờ quay về 25:00
    await expect(dock.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
    await expect(dock.getByRole('button', { name: 'Tắt âm thanh tập trung' })).toHaveAttribute('aria-pressed', 'true')
    const now = await dockSeconds(page)
    expect(now).toBeLessThanOrEqual(last)
    last = now
  }

  // Sau cả loạt chuyển trang, đồng hồ vẫn tiếp tục đếm
  await expect.poll(() => dockSeconds(page), { timeout: 5_000 }).toBeLessThan(last)
  expect(errors).toEqual([])
})
