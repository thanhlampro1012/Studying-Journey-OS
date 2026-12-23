/**
 * Kiểm tra hồi quy các luồng học cũ: dữ liệu ghi vào IndexedDB phải CÒN sau khi tải lại trang.
 */
import { expect, test } from '@playwright/test'
import { enterDemo } from './helpers'

test('Ôn thẻ SM-2: chấm "Tốt" -> thẻ được hẹn lịch, tải lại thì bớt 1 thẻ đến hạn', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('navigation').getByRole('link', { name: /Ôn thẻ/ }).click()

  const left = page.getByText(/^Còn \d+ thẻ/)
  await expect(left).toBeVisible()
  const total = Number((await left.innerText()).match(/Còn (\d+)/)?.[1])
  expect(total).toBeGreaterThan(0)

  await page.getByRole('button', { name: /Lật xem đáp án/ }).click()
  await page.getByRole('button', { name: /^Tốt/ }).click()
  if (total > 1) await expect(left).toContainText(`Còn ${total - 1} thẻ`)

  await page.reload()
  if (total === 1) {
    await expect(page.getByRole('heading', { name: 'Hôm nay hết thẻ rồi' })).toBeVisible()
  } else {
    await expect(left).toContainText(`Còn ${total - 1} thẻ`)
  }
})

test('Môn học: thêm môn mới, +1 chương, dữ liệu còn sau khi tải lại', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('button', { name: 'Thêm môn' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tên môn học').fill('Kiểm thử phần mềm E2E')
  await dialog.getByLabel('Mã môn').fill('SE321')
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

test('Kho lỗi sai: đánh dấu sửa xong thì cập nhật bộ đếm và giữ sau khi tải lại', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('navigation').getByRole('link', { name: /Sổ lỗi sai/ }).click()

  const counter = page.getByText(/Còn \d+ lỗi chưa sửa, \d+ lỗi đã sửa xong/)
  const read = async () => (await counter.innerText()).match(/Còn (\d+) lỗi chưa sửa, (\d+) lỗi/)!.slice(1).map(Number)
  const [open, mastered] = await read()
  expect(open).toBeGreaterThan(0)

  // mở lỗi đầu tiên chưa khắc phục
  await page.getByRole('main').getByRole('listitem').locator('> button').first().click()
  await page.getByRole('button', { name: 'Đã hiểu, đánh dấu sửa xong' }).click()
  await expect(counter).toHaveText(`Còn ${open! - 1} lỗi chưa sửa, ${mastered! + 1} lỗi đã sửa xong.`)

  await page.reload()
  await expect(counter).toHaveText(`Còn ${open! - 1} lỗi chưa sửa, ${mastered! + 1} lỗi đã sửa xong.`)
})

test('Split Reader: sửa ghi chú Markdown có [[wiki]], tự lưu, tải lại vẫn còn và render thành liên kết', async ({ page }) => {
  await enterDemo(page)
  await page.goto('reader?note=note_ospf')
  await page.getByRole('tab', { name: 'Viết' }).click() // ghi chú có sẵn mở ở chế độ Xem
  const editor = page.getByRole('textbox', { name: 'Nội dung ghi chú' })
  await expect(editor).toHaveValue(/OSPF/)

  await editor.press('Control+End')
  await editor.pressSequentially('\n\nGhi chú E2E: so sánh với [[Mô hình OSI]]')
  await expect(page.getByText('Đã lưu')).toBeVisible()

  await page.reload()
  await page.getByRole('tab', { name: 'Viết' }).click()
  await expect(page.getByRole('textbox', { name: 'Nội dung ghi chú' })).toHaveValue(/Ghi chú E2E: so sánh với \[\[Mô hình OSI\]\]/)
  await page.getByRole('tab', { name: 'Xem' }).click()
  await expect(page.getByRole('button', { name: 'Mô hình OSI' })).toBeVisible()
})

test('Thuật toán: thêm bài mới, tìm không dấu ra đúng bài', async ({ page }) => {
  await enterDemo(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Thuật toán' }).click()
  await page.getByRole('button', { name: 'Thêm bài' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thêm bài' })
  await dialog.getByLabel('Tên bài').fill('Đường đi ngắn nhất E2E')
  await dialog.getByLabel('Dạng bài').fill('graphs, shortest paths')
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog).toBeHidden()

  await page.getByPlaceholder('Tên bài, mã bài').fill('duong di ngan nhat e2e')
  const list = page.getByRole('list', { name: 'Danh sách bài' })
  await expect(list.getByText('Đường đi ngắn nhất E2E')).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(1)
})
