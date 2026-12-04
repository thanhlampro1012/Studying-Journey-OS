/**
 * Đo thời gian "nhà tuyển dụng mở link -> dùng được Demo" trên bản build production thật.
 * Chạy: `npm run bench:demo` (tự build trước). Mỗi lượt là một hồ sơ trình duyệt TRỐNG (như người lạ lần đầu vào).
 *
 * Số đo:
 *  - FCP: lúc màn hình chào hiện chữ đầu tiên (First Contentful Paint).
 *  - Vào Demo: từ lúc bấm "Trải nghiệm Demo" tới khi trang Môn học có dữ liệu mẫu
 *    (gồm tải chunk dữ liệu mẫu + ghi vào IndexedDB).
 *  - JS tải lần đầu: tổng dung lượng NÉN (gzip) các file .js mà màn hình chào cần.
 * Không giới hạn mạng/CPU -> đây là số trên máy dev, chỉ để so sánh giữa các phiên bản.
 */
import { spawn, spawnSync } from 'node:child_process'
import { chromium } from '@playwright/test'

const PORT = 4175
const RUNS = 5
const base = `http://localhost:${PORT}`

const server = spawn(`npx vite preview --port ${PORT} --strictPort --bypass-lock`, { shell: true, stdio: 'ignore' })

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) return
    } catch {
      /* chưa lên */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('vite preview không khởi động được')
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

try {
  await waitForServer()
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'msedge' })
  const fcp = []
  const demo = []
  let jsKb = 0

  for (let i = 0; i < RUNS; i++) {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1360, height: 860 } })
    const page = await context.newPage()
    await page.goto(base)
    await page.getByRole('button', { name: /Trải nghiệm Demo/ }).waitFor()
    const perf = await page.evaluate(() => {
      const paint = performance.getEntriesByName('first-contentful-paint')[0]
      const js = performance
        .getEntriesByType('resource')
        .filter((e) => e.name.endsWith('.js'))
        .reduce((sum, e) => sum + e.encodedBodySize, 0)
      return { fcp: paint ? paint.startTime : NaN, js }
    })
    fcp.push(perf.fcp)
    jsKb = perf.js / 1024

    const t0 = Date.now()
    await page.getByRole('button', { name: /Trải nghiệm Demo/ }).click()
    await page.getByText('Mạng máy tính').first().waitFor()
    demo.push(Date.now() - t0)
    await context.close()
  }
  await browser.close()

  console.log(`\nDemo load — ${RUNS} lượt, hồ sơ trống, trung vị:`)
  console.table({
    'FCP màn hình chào (ms)': Math.round(median(fcp)),
    'Bấm Demo -> có dữ liệu (ms)': Math.round(median(demo)),
    'JS tải lần đầu (kB, nén)': Math.round(jsKb),
  })
} finally {
  // shell: true -> phải diệt cả cây tiến trình (npx -> node vite), và chờ xong rồi mới thoát
  if (process.platform === 'win32' && server.pid) spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
  else server.kill()
}
