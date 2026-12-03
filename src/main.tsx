import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { initTheme } from './app/theme/themeStore'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Không tìm thấy #root trong index.html')

initTheme()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
