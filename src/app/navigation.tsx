/** Danh sách trang + link điều hướng, dùng chung cho sidebar (desktop) và menu trượt (mobile). */
import { NavLink } from 'react-router'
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
import { useDueCount } from '@/features/review/useReview'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Chặng sẽ ra mắt — hiển thị mờ cho tới khi làm xong. */
  comingIn?: number
  /** Hiện số đếm (vd. thẻ đến hạn) bên phải. */
  badge?: 'due-cards'
}

export const NAV_ITEMS: NavItem[] = [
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
