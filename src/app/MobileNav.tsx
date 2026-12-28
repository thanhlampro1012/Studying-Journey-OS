/**
 * Điều hướng cho màn hình hẹp (< 768px): sidebar desktop bị ẩn ở đó, trước đây điện thoại không có cách
 * nào chuyển trang ngoài Ctrl+K (mà điện thoại không có bàn phím). Thanh trên cùng gọn: logo, Tìm kiếm,
 * Menu -> menu trượt từ trái với đủ các trang + đổi giao diện + trạng thái đồng bộ.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { FileText, Menu, NotebookPen, Search, X } from 'lucide-react'
import { usePaletteStore } from '@/features/command-palette/paletteStore'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'
import { SyncIndicator } from '@/features/sync/SyncIndicator'
import { useViewerStore } from '@/features/viewer/viewerStore'
import { NavigationItems } from './navigation'
import { ThemeToggle } from './theme/ThemeToggle'

const iconButton = 'press-icon grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground'

export function MobileNav() {
  const togglePalette = usePaletteStore((s) => s.toggle)
  const toggleScratchpad = useScratchpadStore((s) => s.toggle)
  const toggleViewer = useViewerStore((s) => s.toggle)
  const { pathname } = useLocation()
  const menuId = useId()
  // Nhớ menu mở ở trang NÀO: đổi trang bằng bất kỳ cách gì (link, Ctrl+K, nút trong trang) là menu tự đóng
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null)
  const close = () => setOpen(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  // Menu vừa đóng (X / Esc / bấm nền / chuyển trang) -> trả focus về nút Menu để người dùng bàn phím không bị "lạc".
  // Làm trong effect (sau khi DOM đã gỡ menu), gọi focus() ngay trong handler thì bị React render lại làm mất.
  useEffect(() => {
    if (wasOpen.current && !open) menuButton.current?.focus()
    wasOpen.current = open
  }, [open])

  return (
    <div className="border-b border-border bg-card/40 md:hidden print:hidden">
      <div className="flex h-12 items-center gap-1 px-2">
        <button ref={menuButton} type="button" className={iconButton} onClick={() => setOpen(true)} aria-label="Mở menu" aria-expanded={open} aria-controls={menuId}>
          <Menu className="size-5" aria-hidden />
        </button>
        <p className="flex flex-1 items-center gap-2 text-[15px] font-semibold tracking-tight">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-5" /> StudyOS
        </p>
        <button type="button" className={iconButton} onClick={toggleScratchpad} aria-label="Mở bảng nháp (Alt D)">
          <NotebookPen className="size-5" aria-hidden />
        </button>
        <button type="button" className={iconButton} onClick={toggleViewer} aria-label="Mở trình xem tệp (Alt O)">
          <FileText className="size-5" aria-hidden />
        </button>
        <button type="button" className={iconButton} onClick={togglePalette} aria-label="Tìm kiếm và lệnh">
          <Search className="size-5" aria-hidden />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 scrim animate-fade-in" onMouseDown={close}>
          <nav
            id={menuId}
            aria-label="Điều hướng chính"
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === 'Escape' && close()}
            className="animate-drawer-left-in flex h-full w-72 max-w-[85vw] flex-col gap-3 overflow-y-auto border-r border-border bg-card p-3 shadow-soft"
          >
            <div className="flex items-center justify-between px-2">
              <span className="font-semibold">StudyOS</span>
              <button type="button" className={iconButton} onClick={close} aria-label="Đóng menu" autoFocus>
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <ul className="flex-1 space-y-0.5 pl-3">
              <NavigationItems onNavigate={close} />
            </ul>
            <div className="space-y-2 border-t border-border pt-3">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    close()
                    toggleScratchpad()
                  }}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <NotebookPen className="size-4" aria-hidden /> Bảng nháp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    toggleViewer()
                  }}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <FileText className="size-4" aria-hidden /> Xem file
                </button>
              </div>
              <SyncIndicator />
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}
    </div>
  )
}
