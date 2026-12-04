/**
 * Kiểm tra hồi quy các luồng học cũ: dữ liệu ghi vào IndexedDB phải CÒN sau khi tải lại trang.
 */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('Ôn thẻ SM-2: chấm "Tốt" -> thẻ được hẹn lịch, tải lại thì bớt 1 thẻ đến hạn', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('navigation').getByRole('link', { name: /Ôn thẻ/ }).click()

  const progress = page.getByText(/Đã xong \d+\/\d+/)
  await expect(progress).toBeVisible()
  const total = Number((await progress.innerText()).match(/\/(\d+)/)?.[1])
  expect(total).toBeGreaterThan(0)

  await page.getByRole('button', { name: /Hiện đáp án/ }).click()
  await page.getByRole('button', { name: /^Tốt/ }).click()
  await expect(page.getByText(`Đã xong 1/${total}`)).toBeVisible()

  await page.reload()
  if (total === 1) {
    await expect(page.getByText('Không còn thẻ nào đến hạn hôm nay')).toBeVisible()
  } else {
    await expect(page.getByText(`Đã xong 0/${total - 1}`)).toBeVisible()
  }
})

test('Môn học: thêm môn mới, +1 chương, dữ liệu còn sau khi tải lại', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('button', { name: 'Thêm môn' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('VD: Hệ điều hành').fill('Kiểm thử phần mềm E2E')
  await dialog.getByPlaceholder('CS300').fill('SE321')
  await dialog.getByLabel('Tổng số chương').fill('8')
  await dialog.getByLabel('Đã học').fill('2')
  await dialog.getByRole('button', { name: 'Thêm môn' }).click()
  await expect(dialog).toBeHidden()

  const name = 'Kiểm thử phần mềm E2E'
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await page.getByRole('button', { name: `Đánh dấu học xong thêm 1 chương môn ${name}` }).click()
  await expect(page.getByRole('progressbar', { name: `Tiến độ ${name}` })).toHaveAttribute('aria-valuenow', '38') // 3/8

  await page.reload()
  await expect(page.getByRole('progressbar', { name: `Tiến độ ${name}` })).toHaveAttribute('aria-valuenow', '38')

  // Form chặn dữ liệu sai (Zod): bỏ trống tên
  await page.getByRole('button', { name: 'Thêm môn' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Thêm môn' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('Kho lỗi sai: đánh dấu "Đã khắc phục" cập nhật bộ đếm và giữ sau khi tải lại', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('navigation').getByRole('link', { name: /Kho lỗi sai/ }).click()

  const counter = page.getByText(/\d+ chưa khắc phục · \d+ đã khắc phục/)
  const read = async () => (await counter.innerText()).match(/(\d+) chưa khắc phục · (\d+) đã/)!.slice(1).map(Number)
  const [open, mastered] = await read()
  expect(open).toBeGreaterThan(0)

  // mở lỗi đầu tiên chưa khắc phục
  await page.locator('li:not(.opacity-60) > button').first().click()
  await page.getByRole('button', { name: 'Đã khắc phục' }).click()
  await expect(counter).toHaveText(`${open! - 1} chưa khắc phục · ${mastered! + 1} đã khắc phục`)

  await page.reload()
  await expect(counter).toHaveText(`${open! - 1} chưa khắc phục · ${mastered! + 1} đã khắc phục`)
})

test('Split Reader: sửa ghi chú Markdown có [[wiki]], tự lưu, tải lại vẫn còn và render thành liên kết', async ({ page }) => {
  await enterDemo(page)
  await page.goto('/reader?note=note_ospf')
  await page.getByRole('tab', { name: 'Viết' }).click() // ghi chú có sẵn mở ở chế độ Xem
  const editor = page.getByRole('textbox', { name: 'Nội dung ghi chú (Markdown)' })
  await expect(editor).toHaveValue(/OSPF/)

  await editor.press('Control+End')
  await editor.pressSequentially('\n\nGhi chú E2E: so sánh với [[Mô hình OSI]]')
  await expect(page.getByText('Đã lưu')).toBeVisible()

  await page.reload()
  await page.getByRole('tab', { name: 'Viết' }).click()
  await expect(page.getByRole('textbox', { name: 'Nội dung ghi chú (Markdown)' })).toHaveValue(/Ghi chú E2E: so sánh với \[\[Mô hình OSI\]\]/)
  await page.getByRole('tab', { name: 'Xem' }).click()
  await expect(page.getByRole('button', { name: 'Mô hình OSI' })).toBeVisible()
})

test('Thuật toán: thêm bài mới, tìm không dấu ra đúng bài', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Thuật toán' }).click()
  await page.getByRole('button', { name: 'Thêm bài' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thêm bài thuật toán' })
  await dialog.getByPlaceholder('VD: Dijkstra?').fill('Đường đi ngắn nhất E2E')
  await dialog.getByPlaceholder('dp, greedy').fill('graphs, shortest paths')
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog).toBeHidden()

  await page.getByPlaceholder('Tìm bài, mã bài, tag…').fill('duong di ngan nhat e2e')
  const list = page.getByRole('list', { name: 'Danh sách bài' })
  await expect(list.getByText('Đường đi ngắn nhất E2E')).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(1)
})
