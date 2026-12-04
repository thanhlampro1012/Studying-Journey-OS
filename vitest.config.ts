import { defineConfig } from 'vitest/config'
import { alias, define } from './vite.config.ts'

export default defineConfig({
  resolve: { alias },
  define,
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})
