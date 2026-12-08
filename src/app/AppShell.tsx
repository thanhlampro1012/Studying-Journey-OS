/**
 * Root Layout. Route con render trong <Outlet/>; mọi thứ NGOÀI Outlet (sidebar, banner,
 * Focus Dock) không bị unmount khi chuyển trang. Hơn thế nữa, Focus Dock chỉ là phần hiển thị; state thật nằm trong focusStore + audioEngine (singleton)
 * nên âm thanh và đồng hồ không bao giờ bị ngắt, kể cả khi AppShell remount.
 */
import { lazy, Suspense } from 'react'
import { Outlet, useLocation, useMatch } from 'react-router'
import { ErrorBoundary } from './ErrorBoundary'
import { cn } from '@/lib/cn'
import { usePaletteStore } from '@/features/command-palette/paletteStore'
import { ModeBanner } from '@/features/demo-tour/ModeBanner'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'
import { FocusDock } from '@/features/focus-studio/FocusDock'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { MicroLogDialog } from '@/features/focus-studio/MicroLogDialog'
import { YouTubePlayer } from '@/features/focus-studio/YouTubePlayer'
import { FileDropZone } from '@/features/viewer/FileDropZone'
import { useViewerStore } from '@/features/viewer/viewerStore'
import { ConflictNotices, SyncIndicator } from '@/features/sync/SyncIndicator'
import { MobileNav } from './MobileNav'
import { NavigationItems } from './navigation'
import { useRepository } from './RepositoryProvider'
import { useGlobalHotkeys } from './useGlobalHotkeys'
import { ThemeToggle } from './theme/ThemeToggle'

// Tách khỏi chunk chính: không cần cho lần vẽ đầu tiên.
// Bảng lệnh + bảng nháp chỉ tải khi mở lần đầu; phím tắt mở chúng nằm ở useGlobalHotkeys.
const CommandPalette = lazy(() => import('@/features/command-palette/CommandPalette').then((m) => ({ default: m.CommandPalette })))
const ScratchpadDrawer = lazy(() => import('@/features/scratchpad/ScratchpadDrawer').then((m) => ({ default: m.ScratchpadDrawer })))
const RecruiterTour = lazy(() => import('@/features/demo-tour/RecruiterTour').then((m) => ({ default: m.RecruiterTour })))
// Panel xem file: chỉ tải khi mở lần đầu (Alt O / kéo thả nằm ở FileDropZone, vẫn trong chunk chính)
const ViewerPanel = lazy(() => import('@/features/viewer/ViewerPanel').then((m) => ({ default: m.ViewerPanel })))

export function AppShell() {
  const zenMode = useFocusStore((s) => s.zenMode)
  // Reader và Tiếng Anh (iframe) chiếm trọn vùng nội dung, tự lo cuộn bên trong
  const isReader = useMatch('/reader') !== null
  const isEnglish = useMatch('/english') !== null
  const fullBleed = isReader || isEnglish
  const { pathname } = useLocation()
  const isGuest = useRepository().mode === 'guest'
  const togglePalette = usePaletteStore((s) => s.toggle)
  const toggleScratchpad = useScratchpadStore((s) => s.toggle)
  const toggleViewer = useViewerStore((s) => s.toggle)
  const viewerOpen = useViewerStore((s) => s.open)
  const paletteOpen = usePaletteStore((s) => s.open)
  const scratchpadOpen = useScratchpadStore((s) => s.open)
  useGlobalHotkeys()
  return (
    // print:* -> khi in (Báo cáo học kỳ) chỉ còn nội dung trang, không còn khung app
    <div className="flex h-dvh flex-col bg-background text-foreground print:block print:h-auto">
      <a href="#main-content" className="skip-link print:hidden">
        Bỏ qua tới nội dung chính
      </a>
      {!zenMode && (
        <div className="print:hidden">
          <ModeBanner />
        </div>
      )}
      {/* Màn hình hẹp: sidebar ẩn -> thanh trên cùng có nút Menu + Tìm kiếm */}
      {!zenMode && <MobileNav />}
      <div className="flex min-h-0 flex-1 print:block">
        <nav
          aria-label="Điều hướng chính"
          className={cn('hidden w-56 shrink-0 flex-col border-r border-border bg-card/40 p-3 print:hidden', !zenMode && 'md:flex')}
        >
          <p className="mb-4 flex items-center gap-2 px-2 text-[15px] font-semibold tracking-tight">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6" /> StudyOS
          </p>
          <ul className="flex-1 space-y-0.5">
            <NavigationItems />
          </ul>
          <div className="mt-3 space-y-2 border-t border-border pt-3">
            <SyncIndicator />
            <button
              type="button"
              onClick={togglePalette}
              className="w-full rounded-md px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
            >
              <kbd className="rounded border border-border bg-background px-1 font-mono">Ctrl K</kbd> mở bảng lệnh
            </button>
            <button
              type="button"
              onClick={toggleScratchpad}
              className="w-full rounded-md px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
            >
              <kbd className="rounded border border-border bg-background px-1 font-mono">Alt D</kbd> bảng nháp
            </button>
            <button
              type="button"
              onClick={toggleViewer}
              className="w-full rounded-md px-2 py-1 text-left text-[11px] text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
            >
              <kbd className="rounded border border-border bg-background px-1 font-mono">Alt O</kbd> mở / xem file
            </button>
            <ThemeToggle />
          </div>
        </nav>
        <main
          id="main-content"
          tabIndex={-1}
          className={cn('min-w-0 flex-1 outline-none print:overflow-visible print:p-0', fullBleed ? 'overflow-hidden' : 'overflow-y-auto p-4 sm:p-6')}
        >
          {/* key theo đường dẫn -> mỗi lần chuyển trang, nội dung trượt nhẹ lên (Focus Dock ở ngoài nên không bị ảnh hưởng) */}
          <div key={pathname} className={cn('animate-enter', fullBleed && 'h-full')}>
            <ErrorBoundary scope="page">
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
        {/* Panel xem file kiểu artifact: cùng hàng với nội dung, mở ở mọi trang */}
        {viewerOpen && (
          <Suspense fallback={null}>
            <ViewerPanel />
          </Suspense>
        )}
      </div>
      <div className="print:hidden">
        <FocusDock />
      </div>
      {/* Ngoài <Outlet/>: chuyển trang nhạc YouTube vẫn phát */}
      <YouTubePlayer />
      <FileDropZone />
      <MicroLogDialog />
      <ConflictNotices />
      <Suspense fallback={null}>
        {paletteOpen && <CommandPalette />}
        {scratchpadOpen && <ScratchpadDrawer />}
        {isGuest && !zenMode && <RecruiterTour />}
      </Suspense>
    </div>
  )
}
