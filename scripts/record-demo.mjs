/**
 * Chụp các cảnh cho ảnh GIF demo ở đầu README, trên bản build production thật (Demo Mode, không gọi mạng).
 *
 * Chạy (PowerShell):
 *   npx vite build
 *   node scripts/record-demo.mjs            # chụp vào thư mục tạm, in đường dẫn
 *   python scripts/make-demo-gif.py <thư mục vừa in> docs/media/demo.gif
 *
 * Mỗi cảnh = 1 ảnh PNG + thời gian hiển thị (frames.json). Đi đúng như người dùng: bấm Demo, bật Focus Dock
 * rồi chuyển trang bằng thanh bên (đồng hồ chạy suốt), Ctrl+K, đổi sang giao diện sáng ở cuối.
 * Cảnh nào lỗi thì bỏ qua và in cảnh báo, không làm hỏng cả lượt chụp.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const PORT = 4176
const base = `http://localhost:${PORT}/`
const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'studyos-demo-'))
const DAY = 86_400_000

const LECTURE_HTML = `<!doctype html><meta charset="utf-8"><style>
  body { font: 15px/1.6 'Segoe UI', Arial, sans-serif; color: #1f2328; margin: 48px 56px; }
  h1 { font-size: 26px; margin: 0 0 4px; } .sub { color: #59636e; margin: 0 0 28px; }
  h2 { font-size: 18px; margin: 26px 0 8px; border-bottom: 1px solid #d1d9e0; padding-bottom: 4px; }
  pre { background: #f6f8fa; border: 1px solid #d1d9e0; border-radius: 6px; padding: 12px 14px; font: 13px/1.5 Consolas, monospace; }
  .box { background: #ddf4ff; border-left: 4px solid #0969da; padding: 10px 14px; border-radius: 4px; }
</style>
<h1>Bài 5 · Đường đi ngắn nhất: Dijkstra</h1>
<p class="sub">Cấu trúc dữ liệu &amp; Giải thuật · Tuần 9</p>
<h2>1. Ý tưởng</h2>
<p>Luôn mở rộng đỉnh có khoảng cách tạm thời nhỏ nhất. Khi một đỉnh được lấy ra khỏi hàng đợi ưu tiên,
khoảng cách của nó đã là tối ưu, vì mọi cạnh đều có trọng số không âm.</p>
<div class="box">Điều kiện: trọng số cạnh w(u, v) ≥ 0. Có cạnh âm thì dùng Bellman-Ford.</div>
<h2>2. Mã giả</h2>
<pre>dist[s] = 0; mọi đỉnh khác = ∞
pq.push((0, s))
while pq không rỗng:
    (d, u) = pq.pop_min()
    if d > dist[u]: continue
    for (v, w) in adj[u]:
        if dist[u] + w &lt; dist[v]:
            dist[v] = dist[u] + w
            pq.push((dist[v], v))</pre>
<h2>3. Độ phức tạp</h2>
<p>Dùng heap nhị phân: O((V + E) log V). Dùng mảng thường: O(V²), tốt hơn khi đồ thị dày.</p>
<h2>4. Ứng dụng</h2>
<p>Giao thức định tuyến link-state (OSPF), bản đồ chỉ đường, mạng lưới giao thông.</p>`

const server = spawn(`npx vite preview --port ${PORT} --strictPort`, { shell: true, stdio: 'ignore' })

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

const frames = []

try {
  await waitForServer()
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'msedge' })
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: 'dark',
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
  })
  const page = await context.newPage()
  // Tắt sẵn Tour (để thẻ tour không che giao diện) + dữ liệu mẫu của app từ vựng cho trang Tiếng Anh
  await page.addInitScript((day) => {
    localStorage.setItem('studyos:recruiter-tour', JSON.stringify({ status: 'dismissed', done: [], startedAt: null, finishedAt: null }))
    const now = Date.now()
    const key = (t) => {
      const d = new Date(t)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    const dailyDev = { demo: {} }
    for (let i = 0; i < 14; i++) dailyDev.demo[key(now - i * day)] = { r: 8 + ((i * 7) % 23), ok: 6, bad: 2, nw: i % 4 }
    const progress = {}
    for (let i = 0; i < 120; i++) progress[`w${i}`] = [1, now + ((i % 5) - 1) * day, 2, 1, 0, now - 2 * day]
    localStorage.setItem('linhlam_vocab_v5', JSON.stringify({ v: 5, progress, mine: [], dailyDev }))
  }, DAY)
  // Không để iframe/app ngoài gọi mạng thật
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ contentType: 'text/html', body: '' }))

  page.on('dialog', (d) => d.accept()) // hộp xác nhận rời bài thi
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  const pause = (ms) => page.waitForTimeout(ms)

  async function scene(name, ms, act) {
    try {
      await act()
      const file = `${String(frames.length).padStart(2, '0')}-${name}.png`
      await page.screenshot({ path: join(out, file) })
      frames.push({ file, ms })
      console.log('✓', name)
    } catch (e) {
      console.warn('⚠ bỏ qua cảnh', name, '-', e.message.split('\n')[0])
    }
  }
  const go = (label) => async () => {
    await nav.getByRole('link', { name: label }).click()
    await pause(900)
  }

  await scene('welcome', 1200, async () => {
    await page.goto(base)
    await page.getByRole('button', { name: /Trải nghiệm Demo/ }).waitFor()
    await pause(500)
  })
  await scene('subjects', 1300, async () => {
    await page.getByRole('button', { name: /Trải nghiệm Demo/ }).click()
    await page.getByRole('heading', { name: 'Môn học học kỳ này' }).waitFor()
    const dock = page.locator('footer[aria-label="Focus Dock"]')
    await dock.getByRole('button', { name: 'Bắt đầu' }).click()
    await pause(2200)
  })
  await scene('palette', 1200, async () => {
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox').fill('dijkstra')
    await pause(700)
  })
  await scene('reader', 2000, async () => {
    await page.keyboard.press('Escape')
    // PDF bài giảng mẫu tự tạo (dự án không kèm PDF nào), mở bằng nút "Thêm PDF" như người dùng
    const pdfPath = join(out, 'bai-giang-mau.pdf')
    const printer = await context.newPage()
    await printer.setContent(LECTURE_HTML)
    await printer.pdf({ path: pdfPath, format: 'A4', printBackground: true })
    await printer.close()
    await page.goto(`${base}reader?note=note_dijkstra`)
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Thêm PDF' }).click()])
    await chooser.setFiles(pdfPath)
    await pause(1200)
    // Gắn PDF vào môn rồi mở đúng ghi chú Dijkstra bên phải
    const pick = async (hasOption, wanted) => {
      const select = page.locator('select', { has: page.locator('option', { hasText: hasOption }) }).first()
      const value = await select.locator('option', { hasText: wanted }).first().getAttribute('value')
      await select.selectOption(value ?? '')
    }
    await pick('Không gắn môn', 'Cấu trúc dữ liệu')
    await pick('Dijkstra', 'Dijkstra')
    await pause(1500)
  })
  await scene('review', 900, go(/Ôn thẻ/))
  await scene('review-answer', 1200, async () => {
    await page.getByRole('button', { name: /Hiện đáp án/ }).click()
    await pause(500)
  })
  await scene('mistakes', 1100, go(/Kho lỗi sai/))
  await scene('analytics', 1500, go('Thống kê'))
  await scene('graph', 1600, async () => {
    await nav.getByRole('link', { name: 'Đồ thị tri thức' }).click()
    await pause(2600)
  })
  await scene('algo', 1100, go('Thuật toán'))
  await scene('english', 1400, go(/Tiếng Anh/))
  await scene('exam', 1300, async () => {
    await nav.getByRole('link', { name: 'Thi thử' }).click()
    await page.getByRole('link', { name: 'Thi thường' }).first().click()
    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
    await pause(900)
  })
  await scene('light', 1800, async () => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto(`${base}analytics`)
    await page.getByRole('heading', { level: 1, name: 'Thống kê' }).waitFor()
    await pause(1100)
  })

  writeFileSync(join(out, 'frames.json'), JSON.stringify(frames, null, 2))
  await browser.close()
  console.log(`\n${frames.length} cảnh -> ${out}`)
} finally {
  if (process.platform === 'win32' && server.pid) spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
  else server.kill()
}
