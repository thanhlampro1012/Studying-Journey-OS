// Cấu hình riêng cho `npm run bench`: chỉ chạy tests/bench (tách khỏi unit test để CI không phụ thuộc tốc độ máy).
import { defineConfig } from 'vitest/config'
import { alias, define } from './vite.config.ts'

export default defineConfig({
  resolve: { alias },
  define,
  test: { environment: 'node', include: ['tests/bench/**/*.bench.ts'], setupFiles: ['tests/setup.ts'] },
})
