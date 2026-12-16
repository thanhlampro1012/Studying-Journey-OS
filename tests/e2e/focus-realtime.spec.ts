import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import { cloudSession, dockSeconds, mockHost } from './helpers'

test.use({ serviceWorkers: 'block' })

const dock = (page: Page) => page.getByRole('contentinfo', { name: 'Focus Dock' })
const button = (page: Page, name: string) => dock(page).getByRole('button', { name, exact: true })

// Hai trình duyệt chạy client Supabase thật, chỉ thay WebSocket và REST bằng máy chủ giả.
function focusServer() {
  const peers = new Map<WebSocketRoute, string>()
  const writes: unknown[] = []

  async function open(page: Page, url: string, userId?: string) {
    await cloudSession(page, undefined, userId)
    await page.clock.install()
    await page.route(mockHost + '/**', (route) => {
      const req = route.request()
      if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/focus_sessions')) {
        writes.push(req.postDataJSON())
        return route.fulfill({ status: 201, body: '' })
      }
      return route.fulfill({ json: [], headers: { 'content-range': '*/0' } })
    })
    let ready = false
    await page.routeWebSocket('wss://studyos-e2e.invalid/realtime/v1/**', (ws) => {
      ws.onClose(() => peers.delete(ws))
      ws.onMessage((raw) => {
        // Realtime v2 gửi Broadcast dạng binary. Bỏ join_ref và ref khi chuyển cho máy nhận.
        if (typeof raw !== 'string') {
          expect(raw[0]).toBe(3)
          const start = 7 + raw.readUInt8(1) + raw.readUInt8(2)
          const end = start + raw.readUInt8(3)
          const topic = raw.toString('utf8', start, end)
          const label = raw.toString('utf8', end, end + raw.readUInt8(4))
          expect(topic).toBe(peers.get(ws))
          if (label === 'hello') ready = true
          const frame = Buffer.concat([Buffer.from([4]), raw.subarray(3, 7), raw.subarray(start)])
          for (const [peer, channel] of peers) {
            if (peer !== ws && channel === topic) peer.send(frame)
          }
          return
        }
        const [join, ref, topic, event, payload] = JSON.parse(raw)
        if (event === 'phx_join') {
          expect(payload.config.private).toBe(true)
          expect(topic).toMatch(/^realtime:focus:/)
          peers.set(ws, topic)
        }
        if (ref) ws.send(JSON.stringify([join, ref, topic, 'phx_reply', { status: 'ok', response: {} }]))
      })
    })
    await page.goto(url)
    await expect.poll(() => ready).toBe(true)
  }
  return { open, writes }
}

test('Pomodoro Cloud trên hai thiết bị: mở muộn, tạm dừng, tiếp tục, chỉ máy bắt đầu ghi nhật ký', async ({ page, browser }) => {
  const server = focusServer()
  await server.open(page, './')
  await button(page, 'Bắt đầu').click()
  await page.clock.fastForward(65_000)
  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' })
  try {
    await server.open(mobile, page.url())
    await expect(button(mobile, 'Tạm dừng')).toBeVisible()
    await button(mobile, 'Tạm dừng').click()
    await expect(button(page, 'Tiếp tục')).toBeVisible()
    expect(Math.abs(await dockSeconds(page) - await dockSeconds(mobile))).toBeLessThanOrEqual(1)
    await button(page, 'Tiếp tục').click()
    await expect(button(mobile, 'Tạm dừng')).toBeVisible()
    await button(mobile, 'Kết thúc & ghi nhật ký').click()
    const log = page.getByRole('dialog', { name: 'Hoàn thành 1 phút tập trung' })
    await expect(log).toBeVisible()
    await expect(button(mobile, 'Bắt đầu')).toBeVisible()
    await expect(mobile.getByRole('dialog')).toHaveCount(0)
    await log.getByLabel('Vừa hoàn thành gì?').fill('Ôn đồ thị')
    await log.getByRole('button', { name: /Lưu & nghỉ/ }).click()
    await expect(dock(mobile)).toContainText('Đang nghỉ')
    await expect.poll(() => server.writes).toMatchObject([{ actual_minutes: 1, micro_log_done: 'Ôn đồ thị' }])
  } finally {
    await mobile.close()
  }
})

test('đổi tài khoản trên một máy giữ phiên tạm dừng riêng cho người bắt đầu', async ({ page, context }) => {
  const server = focusServer()
  await server.open(page, './')
  await button(page, 'Bắt đầu').click()
  await button(page, 'Tạm dừng').click()
  await expect(button(page, 'Tiếp tục')).toBeVisible()
  await page.close()

  const other = await context.newPage()
  await server.open(other, './', '02020202-0202-4202-8202-020202020202')
  await expect(button(other, 'Bắt đầu')).toBeVisible()
  await other.close()
  const original = await context.newPage()
  await server.open(original, './')
  await expect(button(original, 'Tiếp tục')).toBeVisible()
  expect(server.writes).toEqual([])
})

test('máy mở lại sau khi mất kết nối bỏ phiên đã hủy, hết giờ chỉ chủ phiên ghi 25 phút', async ({ page, browser }) => {
  const server = focusServer()
  await server.open(page, './')
  const other = await browser.newContext({ serviceWorkers: 'block' })
  try {
    const first = await other.newPage()
    await server.open(first, page.url())
    await button(page, 'Bắt đầu').click()
    await expect(button(first, 'Tạm dừng')).toBeVisible()
    await first.close()
    await button(page, 'Hủy phiên').click()
    await expect(button(page, 'Bắt đầu')).toBeVisible()

    const reopened = await other.newPage()
    await server.open(reopened, page.url())
    await expect(button(reopened, 'Bắt đầu')).toBeVisible()
    await button(page, 'Bắt đầu').click()
    await expect(button(reopened, 'Tạm dừng')).toBeVisible()
    await Promise.all([page.clock.fastForward(25 * 60_000), reopened.clock.fastForward(25 * 60_000)])
    await expect(button(reopened, 'Bắt đầu')).toBeVisible()
    await expect(reopened.getByRole('dialog')).toHaveCount(0)
    const log = page.getByRole('dialog', { name: 'Hoàn thành 25 phút tập trung' })
    await log.getByRole('button', { name: 'Bỏ qua ghi chú' }).click()
    await expect.poll(() => server.writes).toMatchObject([{ actual_minutes: 25, micro_log_done: null }])
  } finally {
    await other.close()
  }
})

test('lưu nhật ký cũ không ngắt phiên mới vừa bắt đầu trên máy khác', async ({ page, browser }) => {
  const server = focusServer()
  await server.open(page, './')
  const second = await browser.newPage({ serviceWorkers: 'block' })
  try {
    await server.open(second, page.url())
    await button(page, 'Bắt đầu').click()
    await expect(button(second, 'Tạm dừng')).toBeVisible()
    await page.clock.fastForward(65_000)
    await button(page, 'Kết thúc & ghi nhật ký').click()
    const log = page.getByRole('dialog', { name: /phút tập trung/ })
    await expect(log).toBeVisible()
    await button(second, 'Bắt đầu').click()
    await expect(dock(page)).toContainText('Đang tập trung')
    await log.getByRole('button', { name: /Lưu & nghỉ/ }).click()
    await expect(log).toBeHidden()
    await expect.poll(() => server.writes.length).toBe(1)
    await expect(dock(page)).toContainText('Đang tập trung')
    await expect(dock(second)).toContainText('Đang tập trung')
  } finally {
    await second.close()
  }
})
