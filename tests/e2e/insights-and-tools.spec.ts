/**
 * Các tính năng mới của Chặng 5: Bản đồ điểm yếu, Ảnh tổng kết tuần, Báo cáo học kỳ, Bảng nháp (Alt + D),
 * và Error Boundary (trang lỗi không kéo sập Focus Dock).
 */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('Thống kê: bảng điểm các môn + phiếu bé ngoan mở bằng ?wrapup=1', async ({ page }) => {
  await enterDemo(page)
  await page.goto('analytics?wrapup=1')
  await expect(page.getByRole('heading', { name: 'Bảng điểm các môn' })).toBeVisible()
  const wrapup = page.getByRole('dialog')
  await expect(wrapup.getByRole('img', { name: /^Phiếu tuần/ })).toBeVisible()
  await wrapup.getByRole('button', { name: 'Đóng' }).click()
  await expect(wrapup).toBeHidden()
})

test('Báo cáo học kỳ: đổi khoảng thời gian, có nút lưu PDF', async ({ page }) => {
  await enterDemo(page)
  await page.goto('report')
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo học kỳ' })).toBeVisible()
  await page.getByLabel('Khoảng thời gian').selectOption({ label: 'Từ trước tới nay' })
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo học kỳ' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Báo cáo học kỳ' })).toContainText('Từ trước tới nay')
  await expect(page.getByRole('button', { name: /lưu PDF/ })).toBeEnabled()
})

test('Bảng nháp Alt + D: vẽ, hoàn tác, tự lưu qua tải lại', async ({ page }) => {
  await enterDemo(page)
  await page.keyboard.press('Alt+d')
  const pad = page.getByRole('complementary', { name: 'Bảng nháp' })
  await expect(pad).toBeVisible()

  const canvas = pad.getByLabel('Vùng vẽ')
  const box = (await canvas.boundingBox())!
  const draw = async (y: number) => {
    await page.mouse.move(box.x + 40, box.y + y)
    await page.mouse.down()
    await page.mouse.move(box.x + 200, box.y + y + 30, { steps: 8 })
    await page.mouse.up()
  }
  await draw(60)
  await draw(160)
  const strokes = () => page.evaluate(() => JSON.parse(localStorage.getItem('studyos:scratchpad') ?? 'null')?.strokes?.length)
  await expect.poll(strokes).toBe(2)
  await pad.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect.poll(strokes).toBe(1)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Vở các môn' })).toBeVisible()
  await page.keyboard.press('Alt+d')
  await expect(page.getByRole('complementary', { name: 'Bảng nháp' }).getByRole('status')).toHaveText('Tự lưu trên máy này')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('complementary', { name: 'Bảng nháp' })).toBeHidden()
})

test.describe('Error Boundary', () => {
  // Service Worker phục vụ file từ cache sẽ vượt qua page.route -> chặn SW trong test này
  test.use({ serviceWorkers: 'block' })

  test('một trang lỗi chỉ hiện thông báo trong vùng nội dung, Focus Dock vẫn chạy, chuyển trang là hồi phục', async ({ page }) => {
    await page.route(/\/assets\/GraphPage-[^/]+\.js$/, (route) =>
      route.fulfill({ contentType: 'application/javascript', body: 'throw new Error("Lỗi giả lập trong E2E")' }),
    )
    await enterDemo(page)
    await page.getByRole('button', { name: /Bắt đầu/ }).first().click()

    await page.getByRole('navigation').getByRole('link', { name: 'Sơ đồ ghi chú' }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'Trang này bị trục trặc' })
    await expect(alert).toBeVisible()
    await expect(page.getByRole('navigation')).toBeVisible()
    await expect(page.locator('footer[aria-label="Thước giờ"]')).toBeVisible()

    await page.getByRole('navigation').getByRole('link', { name: 'Thống kê' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
    await expect(alert).toBeHidden()
  })
})
