import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { initTheme } from './app/theme/themeStore'
import { installChunkReload } from './lib/chunkReload'
import { initMonitoring } from './lib/monitoring/monitoring'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Không tìm thấy #root trong index.html')

installChunkReload() // bản mới vừa deploy -> file JS cũ bị xóa: tự tải lại một lần
initTheme()
initMonitoring() // no-op nếu không cấu hình VITE_SENTRY_DSN

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary scope="root">
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
