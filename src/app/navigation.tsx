/** Danh sách trang + link điều hướng, dùng chung cho sidebar (desktop) và menu trượt (mobile). */
import { useRepository } from './RepositoryProvider'
import { NavLink } from 'react-router'
import {
  BarChart3,
  BookOpenText,
  CalendarDays,
  Code2,
  Headphones,
  Languages,
  Layers,
  LayoutDashboard,
  Network,
  Swords,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useDueCount } from '@/features/review/useReview'
import { useLinhLamStats } from '@/features/english/useLinhLamStats'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Chặng sẽ ra mắt — hiển thị mờ cho tới khi làm xong. */
  comingIn?: number
  /** Hiện số đếm (vd. thẻ đến hạn) bên phải. */
  badge?: 'due-cards' | 'english-due'
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Môn học', icon: LayoutDashboard },
  { to: '/timetable', label: 'Thời khóa biểu', icon: CalendarDays },
  { to: '/focus', label: 'Focus Studio', icon: Headphones },
  { to: '/reader', label: 'Split Reader', icon: BookOpenText },
  { to: '/review', label: 'Ôn thẻ', icon: Layers, badge: 'due-cards' },
  { to: '/exam', label: 'Thi thử', icon: Swords },
  { to: '/mistakes', label: 'Kho lỗi sai', icon: TriangleAlert },
  { to: '/algo', label: 'Thuật toán', icon: Code2 },
  { to: '/english', label: 'Tiếng Anh', icon: Languages, badge: 'english-due' },
  { to: '/graph', label: 'Đồ thị tri thức', icon: Network },
  { to: '/analytics', label: 'Thống kê', icon: BarChart3 },
]

export function NavigationItems({ onNavigate }: { onNavigate?: () => void }) {
  const demo = useRepository().mode === 'guest'
  const extra = new Set(['/algo', '/english', '/graph'])
  const render = (item: NavItem) => (
    <li key={item.to}><SidebarLink item={item} onNavigate={onNavigate} /></li>
  )
  if (demo) return NAV_ITEMS.map(render)
  return <>
    {NAV_ITEMS.filter((item) => !extra.has(item.to)).map((item) =>
      render(item.to === '/reader' ? { ...item, label: 'Tài liệu và ghi chú' } : item.to === '/focus' ? { ...item, label: 'Tập trung' } : item),
    )}
    <li>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer rounded-md px-2 py-2 text-muted-foreground">Công cụ bổ sung</summary>
        <ul>{NAV_ITEMS.filter((item) => extra.has(item.to)).map(render)}</ul>
      </details>
    </li>
  </>
}

export function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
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
      onClick={onNavigate}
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
      {item.badge === 'english-due' && <EnglishDueBadge />}
    </NavLink>
  )
}

function DueBadge() {
  const due = useDueCount()
  return <CountBadge count={due.data ?? 0} label="thẻ đến hạn" />
}

/** Số từ đến hạn trong LinhLamEnglish (đọc localStorage cùng origin, xem features/english/lib/linhlamStats). */
function EnglishDueBadge() {
  const stats = useLinhLamStats()
  return <CountBadge count={stats?.dueNow ?? 0} label="từ vựng đến hạn" />
}

function CountBadge({ count, label }: { count: number; label: string }) {
  if (!count) return null
  return (
    // key = số thẻ -> mỗi khi số thay đổi, badge "nảy" một nhịp để mắt bắt được
    <span key={count} className="ml-auto animate-pop rounded-full bg-primary/12 px-1.5 text-[11px] font-medium tabular-nums text-primary" aria-label={`${count} ${label}`}>
      {count > 99 ? '99+' : count}
    </span>
  )
}
