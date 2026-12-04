/**
 * E2E (Playwright): chạy trên bản build production thật (`vite preview`), không phải dev server,
 * để bắt cả lỗi chỉ xuất hiện sau khi bundle (lazy chunk, Web Worker, Service Worker).
 *
 * - Trên máy: dùng Microsoft Edge có sẵn (channel 'msedge') -> không phải tải thêm trình duyệt.
 * - Trên CI: Chromium do Playwright cài (`npx playwright install --with-deps chromium`).
 * Cổng 4174 để không đụng `npm run app` (4173) đang mở.
 */
import { defineConfig, devices } from '@playwright/test'

const isCI = !!process.env.CI
const PORT = 4174
// Giống VITE_BASE lúc build: '/' khi chạy local, '/Studying-Journey-OS/' để kiểm tra đúng cấu hình GitHub Pages
const BASE = process.env.VITE_BASE ?? '/'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    // Dấu / cuối bắt buộc: test dùng đường dẫn tương đối ('analytics') để ghép đúng vào BASE
    baseURL: `http://localhost:${PORT}${BASE.endsWith('/') ? BASE : `${BASE}/`}`,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 860 }, ...(isCI ? {} : { channel: 'msedge' }) },
    },
  ],
  webServer: {
    // Cần build trước (`npm run e2e` tự build; CI build ở bước riêng)
    command: `npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}${BASE.endsWith('/') ? BASE : `${BASE}/`}`,
    reuseExistingServer: !isCI,
    timeout: 60_000,
  },
})
