/**
 * Root Layout. Route con render trong <Outlet/>; mọi thứ NGOÀI Outlet (sidebar, banner,
 * Focus Dock) không bị unmount khi chuyển trang. Hơn thế nữa, Focus Dock chỉ là phần hiển thị; state thật nằm trong focusStore + audioEngine (singleton)
 * nên âm thanh và đồng hồ không bao giờ bị ngắt, kể cả khi AppShell remount.
 */
import { NavLink, Outlet, useLocation, useMatch } from 'react-router'
import { ErrorBoundary } from './ErrorBoundary'
import {
  BarChart3,
  BookOpenText,
  Code2,
  Headphones,
  Layers,
  LayoutDashboard,
  Network,
  Swords,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { CommandPalette } from '@/features/command-palette/CommandPalette'
import { usePaletteStore } from '@/features/command-palette/paletteStore'
import { ModeBanner } from '@/features/demo-tour/ModeBanner'
import { RecruiterTour } from '@/features/demo-tour/RecruiterTour'
import { ScratchpadDrawer } from '@/features/scratchpad/ScratchpadDrawer'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'
import { FocusDock } from '@/features/focus-studio/FocusDock'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { MicroLogDialog } from '@/features/focus-studio/MicroLogDialog'
import { useDueCount } from '@/features/review/useReview'
import { ConflictNotices, SyncIndicator } from '@/features/sync/SyncIndicator'
import { useRepository } from './RepositoryProvider'
import { ThemeToggle } from './theme/ThemeToggle'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Chặng sẽ ra mắt — hiển thị mờ cho tới khi làm xong. */
  comingIn?: number
  /** Hiện số đếm (vd. thẻ đến hạn) bên phải. */
  badge?: 'due-cards'
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Môn học', icon: LayoutDashboard },
  { to: '/focus', label: 'Focus Studio', icon: Headphones },
  { to: '/reader', label: 'Split Reader', icon: BookOpenText },
  { to: '/review', label: 'Ôn thẻ', icon: Layers, badge: 'due-cards' },
  { to: '/exam', label: 'Thi thử', icon: Swords },
  { to: '/mistakes', label: 'Kho lỗi sai', icon: TriangleAlert },
  { to: '/algo', label: 'Thuật toán', icon: Code2 },
  { to: '/graph', label: 'Đồ thị tri thức', icon: Network },
  { to: '/analytics', label: 'Thống kê', icon: BarChart3 },
]

export function AppShell() {
  const zenMode = useFocusStore((s) => s.zenMode)
  const fullBleed = useMatch('/reader') !== null // Reader chiếm trọn vùng nội dung, tự cuộn từng cột
  const { pathname } = useLocation()
  const isGuest = useRepository().mode === 'guest'
  const togglePalette = usePaletteStore((s) => s.toggle)
  const toggleScratchpad = useScratchpadStore((s) => s.toggle)
  return (
    // print:* -> khi in (Báo cáo học kỳ) chỉ còn nội dung trang, không còn khung app
    <div className="flex h-dvh flex-col bg-background text-foreground print:block print:h-auto">
      {!zenMode && (
        <div className="print:hidden">
          <ModeBanner />
        </div>
      )}
      <div className="flex min-h-0 flex-1 print:block">
        <nav
          aria-label="Điều hướng chính"
          className={cn('hidden w-56 shrink-0 flex-col border-r border-border bg-card/40 p-3 print:hidden', !zenMode && 'md:flex')}
        >
          <p className="mb-4 flex items-center gap-2 px-2 text-[15px] font-semibold tracking-tight">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6" /> StudyOS
          </p>
          <ul className="flex-1 space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <SidebarLink item={item} />
              </li>
            ))}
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
            <ThemeToggle />
          </div>
        </nav>
        <main className={cn('min-w-0 flex-1 print:overflow-visible print:p-0', fullBleed ? 'overflow-hidden' : 'overflow-y-auto p-6')}>
          {/* key theo đường dẫn -> mỗi lần chuyển trang, nội dung trượt nhẹ lên (Focus Dock ở ngoài nên không bị ảnh hưởng) */}
          <div key={pathname} className={cn('animate-enter', fullBleed && 'h-full')}>
            <ErrorBoundary scope="page">
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
      <div className="print:hidden">
        <FocusDock />
      </div>
      <MicroLogDialog />
      <ConflictNotices />
      <CommandPalette />
      <ScratchpadDrawer />
      {isGuest && !zenMode && <RecruiterTour />}
    </div>
  )
}

function SidebarLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  if (item.comingIn !== undefined) {
    return (
      <span
        className="flex cursor-not-allowed items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground/60"
        title={`Ra mắt ở Chặng ${item.comingIn}`}
      >
        <Icon className="size-4" aria-hidden />
        {item.label}
        <span className="ml-auto text-[10px] uppercase">C{item.comingIn}</span>
      </span>
    )
  }
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cn(
          'pressable relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm',
          isActive
            ? 'bg-secondary font-medium text-foreground before:absolute before:inset-y-1.5 before:-left-3 before:w-0.5 before:rounded-full before:bg-primary'
            : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
        )
      }
    >
      <Icon className="size-4" aria-hidden />
      {item.label}
      {item.badge === 'due-cards' && <DueBadge />}
    </NavLink>
  )
}

function DueBadge() {
  const due = useDueCount()
  if (!due.data) return null
  return (
    // key = số thẻ -> mỗi khi số thay đổi, badge "nảy" một nhịp để mắt bắt được
    <span key={due.data} className="ml-auto animate-pop rounded-full bg-primary/12 px-1.5 text-[11px] font-medium tabular-nums text-primary" aria-label={`${due.data} thẻ đến hạn`}>
      {due.data > 99 ? '99+' : due.data}
    </span>
  )
}
