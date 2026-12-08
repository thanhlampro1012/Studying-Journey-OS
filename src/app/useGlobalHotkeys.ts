/**
 * Phím tắt mở/đóng dùng ở mọi trang: Ctrl/⌘ + K (bảng lệnh), Alt + D (bảng nháp).
 * Đặt ở AppShell (chunk chính) thay vì trong component: bảng lệnh và bảng nháp được lazy-load,
 * nếu phím nằm trong chúng thì bấm trước khi chunk tải xong sẽ bị bỏ qua.
 */
import { useEffect } from 'react'
import { usePaletteStore } from '@/features/command-palette/paletteStore'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'

export function useGlobalHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && key === 'k') {
        e.preventDefault() // chặn Ctrl+K mặc định của trình duyệt (focus thanh tìm kiếm)
        usePaletteStore.getState().toggle()
      } else if (e.altKey && key === 'd') {
        e.preventDefault()
        useScratchpadStore.getState().toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
