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
import { useTourStore } from '@/features/demo-tour/tourStore'
import { WorkspaceMenu } from '@/features/demo-tour/WorkspaceMenu'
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
import { NotebookLabel } from './NotebookLabel'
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
  // Chừa chỗ cho tờ giấy nhớ để nó không che mấy dòng cuối trang
  const tourOpen = useTourStore((s) => s.tour.status !== 'dismissed' && s.open)
  const tourRoom = isGuest && !zenMode ? (tourOpen ? 'pb-72' : 'pb-24') : 'pb-10'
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
      {/* Màn hình hẹp: bìa trái ẩn, thay bằng thanh trên cùng có Menu và Tìm kiếm */}
      {!zenMode && <MobileNav />}
      <div className="flex min-h-0 flex-1 print:block">
        <nav
          aria-label="Điều hướng chính"
          className={cn('hidden w-56 shrink-0 flex-col gap-2.5 overflow-y-auto overflow-x-hidden bg-cover p-3 text-cover-foreground print:hidden', !zenMode && 'md:flex')}
        >
          <NotebookLabel />
          <ul>
            <NavigationItems />
          </ul>
          <div className="mt-auto space-y-2 border-t border-cover-line pt-2">
            <SyncIndicator />
            <div className="grid">
              <ToolButton keys="Ctrl K" onClick={togglePalette}>Tìm nhanh</ToolButton>
              <ToolButton keys="Alt D" onClick={toggleScratchpad}>Giấy nháp</ToolButton>
              <ToolButton keys="Alt O" onClick={toggleViewer}>Mở tệp</ToolButton>
            </div>
            <WorkspaceMenu />
            <ThemeToggle />
          </div>
        </nav>
        <main
          id="main-content"
          tabIndex={-1}
          className={cn('min-w-0 flex-1 outline-none print:overflow-visible print:p-0', fullBleed ? 'overflow-hidden bg-background' : 'paper overflow-y-auto px-4 pt-4 sm:px-8 sm:pt-6', !fullBleed && tourRoom)}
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

function ToolButton({ keys, onClick, children }: { keys: string; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="flex items-baseline rounded-sm px-2 py-0.5 text-sm text-cover-muted hover:bg-white/10 hover:text-cover-foreground">
      {children}
      <kbd className="ml-auto font-sans text-xs">{keys}</kbd>
    </button>
  )
}
