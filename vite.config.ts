import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export const alias = {
  '@': fileURLToPath(new URL('./src', import.meta.url)),
  '@contracts': fileURLToPath(new URL('./contracts', import.meta.url)),
}

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

/** Phiên bản app (từ package.json) — gắn vào báo cáo lỗi để biết lỗi thuộc bản nào. */
export const define = { __APP_VERSION__: JSON.stringify(pkg.version) }

/**
 * Đường dẫn gốc của app. Mặc định '/' (chạy local). GitHub Pages phục vụ app ở /Studying-Journey-OS/ nên workflow deploy
 * đặt VITE_BASE=/Studying-Journey-OS/. Manifest PWA, Service Worker và router đều đi theo giá trị này.
 */
const rawBase = process.env.VITE_BASE ?? '/'
export const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

export default defineConfig({
  base,
  resolve: { alias },
  define,
  worker: { format: 'es' },
  build: {
    // Grammar TextMate của C++ (shiki/dist/langs/cpp.mjs) là 1 module đơn ~797 kB raw (~60 kB gzip), đã tách tải lười theo ngôn ngữ.
    chunkSizeWarningLimit: 850,
    rolldownOptions: {
      output: {
        // Thư viện lõi ít đổi -> chunk riêng, trình duyệt giữ cache qua các bản cập nhật app.
        // Chỉ liệt kê thư viện trang đầu đã cần: KHÔNG gom cả node_modules (sẽ kéo pdf.js, shiki... đang lazy vào lần tải đầu).
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler|react-router|@tanstack|zustand)[\\/]/, priority: 20 },
            { name: 'data-vendor', test: /node_modules[\\/](dexie|zod)[\\/]/, priority: 15 },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: base,
        name: 'StudyOS, cuốn vở điện tử',
        short_name: 'StudyOS',
        description: 'Cuốn vở điện tử của sinh viên: thời khoá biểu, giờ tự học, ghi chú, thẻ ôn, đề thi thử và sổ lỗi sai.',
        lang: 'vi',
        start_url: base,
        scope: base,
        // standalone = cửa sổ riêng, không thanh địa chỉ -> ghim được lên Taskbar Windows
        display: 'standalone',
        theme_color: '#fcfdff',
        background_color: '#fcfdff',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App Shell cache: mở app không cần mạng sau lần đầu
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff2}'],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
})
