/** Mục lục của cuốn vở: danh sách trang và link, dùng chung cho bìa trái (desktop) và menu trượt (mobile). */
import { useRepository } from './RepositoryProvider'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { useDueCount } from '@/features/review/useReview'
import { useLinhLamStats } from '@/features/english/useLinhLamStats'

export interface NavItem {
  to: string
  label: string
  /** Hiện số đếm (vd. thẻ đến hạn) ở cuối dòng, chỗ số trang của mục lục. */
  badge?: 'due-cards' | 'english-due'
  /** Trang mở đầu một nhóm mới: cách ra một chút. */
  opens?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Bàn học' },
  { to: '/timetable', label: 'Thời khoá biểu' },
  { to: '/focus', label: 'Giờ tự học' },
  { to: '/reader', label: 'Đọc và ghi', opens: true },
  { to: '/review', label: 'Ôn thẻ', badge: 'due-cards' },
  { to: '/exam', label: 'Thi thử' },
  { to: '/mistakes', label: 'Sổ lỗi sai' },
  { to: '/analytics', label: 'Thống kê' },
  { to: '/algo', label: 'Thuật toán', opens: true },
  { to: '/english', label: 'Tiếng Anh', badge: 'english-due' },
  { to: '/graph', label: 'Sơ đồ ghi chú' },
]

/** Sinh viên ngành nào cũng dùng các trang đầu; ba trang này gập lại trong sổ cá nhân. */
const EXTRA = new Set(['/algo', '/english', '/graph'])

export function NavigationItems({ onNavigate }: { onNavigate?: () => void }) {
  const demo = useRepository().mode === 'guest'
  const render = (item: NavItem) => (
    <li key={item.to} className={cn(item.opens && 'mt-1.5 border-t border-cover-line pt-1.5')}>
      <SidebarLink item={item} onNavigate={onNavigate} />
    </li>
  )
  if (demo) return NAV_ITEMS.map(render)
  return (
    <>
      {NAV_ITEMS.filter((item) => !EXTRA.has(item.to)).map(render)}
      <li className="mt-2 border-t border-cover-line pt-2">
        <details className="text-sm">
          <summary className="cursor-pointer rounded-sm px-2 py-1.5 text-cover-muted hover:text-cover-foreground">Trang thêm</summary>
          <ul>{NAV_ITEMS.filter((item) => EXTRA.has(item.to)).map((item) => render({ ...item, opens: false }))}</ul>
        </details>
      </li>
    </>
  )
}

export function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'pressable flex items-baseline gap-1.5 rounded-sm px-2 py-[0.2rem] text-[0.95rem] max-md:min-h-11 max-md:items-center',
          isActive
            ? // Trang đang mở: mảnh giấy đánh dấu thò ra khỏi bìa, liền với trang vở
              'relative -mr-3 rounded-r-none bg-background pr-5 font-semibold text-foreground'
            : 'text-cover-foreground hover:bg-white/10',
        )
      }
    >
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
    <>
      <span className="mb-1 min-w-3 flex-1 self-end border-b-2 border-dotted border-current opacity-40" aria-hidden />
      {/* key = số đếm: số đổi thì nảy một nhịp để mắt bắt được */}
      <span key={count} className="animate-pop font-semibold tabular-nums" aria-label={`${count} ${label}`}>
        {count > 99 ? '99+' : count}
      </span>
    </>
  )
}
