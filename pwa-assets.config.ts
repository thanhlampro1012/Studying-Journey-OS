/** Sinh icon PWA từ public/favicon.svg: `npm run generate-pwa-assets`. Icon có nền là cuốn vở đặt trên mặt bàn gỗ. */
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const desk = { background: '#f2d999' }

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { sizes: [512], padding: 0.36, resizeOptions: desk },
    apple: { sizes: [180], padding: 0.2, resizeOptions: desk },
  },
  images: ['public/favicon.svg'],
})
