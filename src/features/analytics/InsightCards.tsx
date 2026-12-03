/** Các khối nhỏ của trang Thống kê: tổng kết tuần, dự báo thẻ đến hạn, điểm yếu. */
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { ROOT_CAUSES } from '@/features/mistakes/lib/mistakes'
import { cn } from '@/lib/cn'
import type { Mistake } from '@/types/domain'
import { changePct, type ChapterStat, type WeekStats } from './lib/studyStats'

export function Panel({ title, hint, children, className }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-border bg-card p-4', className)}>
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </header>
      {children}
    </section>
  )
}

function Delta({ current, previous }: { current: number; previous: number }) {
  const pct = changePct(current, previous)
  if (pct === null) return <span className="text-[11px] text-muted-foreground">tuần trước: 0</span>
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn('flex items-center gap-0.5 text-[11px] tabular-nums', pct > 0 ? 'text-success' : pct < 0 ? 'text-destructive' : 'text-muted-foreground')}>
      <Icon className="size-3" aria-hidden />
      {pct > 0 ? '+' : ''}
      {pct}% so với tuần trước
    </span>
  )
}

export function WeeklyWrapUp({ thisWeek, lastWeek }: { thisWeek: WeekStats; lastWeek: WeekStats }) {
  const tiles = [
    { label: 'Giờ tập trung', value: (thisWeek.minutes / 60).toFixed(1), cur: thisWeek.minutes, prev: lastWeek.minutes },
    { label: 'Phiên học', value: String(thisWeek.sessions), cur: thisWeek.sessions, prev: lastWeek.sessions },
    { label: 'Đề thi thử', value: thisWeek.avgScore === null ? String(thisWeek.exams) : `${thisWeek.exams} · TB ${thisWeek.avgScore}%`, cur: thisWeek.exams, prev: lastWeek.exams },
    { label: 'Bài AC', value: String(thisWeek.solved), cur: thisWeek.solved, prev: lastWeek.solved },
  ]
  return (
    <div className="grid grid-cols-2 gap-2">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-lg border border-border p-3">
          <p className="text-xl font-semibold tabular-nums">{t.value}</p>
          <p className="text-xs text-muted-foreground">{t.label}</p>
          <Delta current={t.cur} previous={t.prev} />
        </div>
      ))}
    </div>
  )
}

const weekdayShort = (key: string, i: number) => {
  if (i === 0) return 'Hôm nay'
  const [y, m, d] = key.split('-').map(Number)
  const day = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).getDay()
  return day === 0 ? 'CN' : `T${day + 1}`
}

/** 7 cột: số thẻ đến hạn mỗi ngày (cột hôm nay gồm cả thẻ quá hạn). Ít cột -> ghi số thẳng trên cột. */
export function DueForecast({ days }: { days: { date: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  return (
    <div>
      <div className="flex h-28 items-end gap-2 border-b border-border">
        {days.map((d, i) => (
          <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${weekdayShort(d.date, i)}: ${d.count} thẻ`}>
            <span className="text-[11px] tabular-nums text-muted-foreground">{d.count || ''}</span>
            <span className={cn('w-full max-w-8 rounded-t-[4px]', i === 0 ? 'bg-primary' : 'bg-primary/45')} style={{ height: `${(d.count / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-[10px] text-muted-foreground">
        {days.map((d, i) => (
          <span key={d.date} className="flex-1 text-center">
            {weekdayShort(d.date, i)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Điểm yếu: chương sai nhiều nhất trong thi thử + nguyên nhân lỗi sai chưa khắc phục. */
export function Weakness({ chapters, mistakes }: { chapters: ChapterStat[]; mistakes: Mistake[] }) {
  const open = mistakes.filter((m) => !m.mastered)
  const causes = ROOT_CAUSES.map((r) => ({ ...r, count: open.filter((m) => m.rootCause === r.value).length }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
  const maxCause = Math.max(1, ...causes.map((c) => c.count))
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Chương làm sai nhiều (thi thử)</p>
        {chapters.length === 0 ? (
          <p className="text-xs text-muted-foreground">Chưa có lượt thi nào.</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {chapters.slice(0, 5).map((c) => (
              <li key={c.chapterTag} className="grid grid-cols-[1fr_auto] gap-2">
                <span className="truncate">{c.chapterTag}</span>
                <span className={cn('tabular-nums', c.accuracy < 0.5 ? 'text-destructive' : 'text-muted-foreground')}>
                  {c.correct}/{c.total} đúng
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Nguyên nhân lỗi chưa khắc phục</p>
        {causes.length === 0 ? (
          <p className="text-xs text-muted-foreground">Không còn lỗi mở.</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {causes.map((c) => (
              <li key={c.value} className="grid grid-cols-[7rem_1fr_1.5rem] items-center gap-2">
                <span className="truncate">{c.label}</span>
                <span className="h-1.5 rounded-r-[4px] bg-primary/70" style={{ width: `${(c.count / maxCause) * 100}%` }} aria-hidden />
                <span className="text-right tabular-nums text-muted-foreground">{c.count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
