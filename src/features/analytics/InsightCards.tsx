/** Các khối của trang Thống kê: so tuần này với tuần trước, thẻ sắp đến hạn, chỗ hay sai. */
import { Stacks } from '@/components/Stacks'
import { Tally } from '@/components/Tally'
import { ROOT_CAUSES } from '@/features/mistakes/lib/mistakes'
import { scoreOutOfTen } from '@/features/exam/lib/teacherNote'
import { cn } from '@/lib/cn'
import type { Mistake } from '@/types/domain'
import type { ChapterStat, WeekStats } from './lib/studyStats'
import { formatDuration } from './lib/wrapupCard'

export function Block({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

/** Hai cột cạnh nhau, người xem tự so. Không quy ra phần trăm tăng giảm vì tuần đang dở. */
export function WeekTable({ thisWeek, lastWeek }: { thisWeek: WeekStats; lastWeek: WeekStats }) {
  const exams = (w: WeekStats) => (w.avgScore === null ? String(w.exams) : `${w.exams}, trung bình ${scoreOutOfTen(w.avgScore)}`)
  const rows = [
    ['Thời gian tự học', formatDuration(thisWeek.minutes), formatDuration(lastWeek.minutes)],
    ['Số buổi', String(thisWeek.sessions), String(lastWeek.sessions)],
    ['Đề đã làm', exams(thisWeek), exams(lastWeek)],
    ...(thisWeek.solved || lastWeek.solved ? [['Bài thuật toán giải được', String(thisWeek.solved), String(lastWeek.solved)]] : []),
  ]
  return (
    <table className="w-full table-fixed border-t border-foreground/50 text-sm">
      <thead>
        <tr className="text-left text-muted-foreground">
          <td />
          <th scope="col" className="py-1.5 font-medium">Tuần này</th>
          <th scope="col" className="py-1.5 font-medium">Tuần trước</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, now, before]) => (
          <tr key={label} className="border-t border-border">
            <th scope="row" className="py-2 pr-3 text-left font-normal">{label}</th>
            <td className="py-2 pr-3 font-bold tabular-nums">{now}</td>
            <td className="py-2 tabular-nums text-muted-foreground">{before}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const weekdayShort = (key: string, i: number) => {
  if (i === 0) return 'Nay'
  const [y, m, d] = key.split('-').map(Number)
  const day = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).getDay()
  return day === 0 ? 'CN' : `T${day + 1}`
}

/** Bảy xấp thẻ, xấp càng cao càng nhiều thẻ phải ôn (cột hôm nay gồm cả thẻ quá hạn). */
export function DueForecast({ days }: { days: { date: string; count: number }[] }) {
  if (days.every((d) => d.count === 0)) return <p className="text-sm text-muted-foreground">Bảy ngày tới chưa có thẻ nào đến hạn.</p>
  return <Stacks unit="thẻ" items={days.map((d, i) => ({ key: d.date, label: weekdayShort(d.date, i), value: d.count, hot: i === 0 }))} />
}

/** Chương sai nhiều khi thi thử và nguyên nhân của các lỗi chưa sửa. */
export function WeakSpots({ chapters, mistakes }: { chapters: ChapterStat[]; mistakes: Mistake[] }) {
  const open = mistakes.filter((m) => !m.mastered)
  const causes = ROOT_CAUSES.map((r) => ({ ...r, count: open.filter((m) => m.rootCause === r.value).length }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
  const wrong = chapters.filter((c) => c.correct < c.total).slice(0, 5)
  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
      <Block title="Chương hay sai khi thi thử">
        {wrong.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có chương nào sai. Làm một đề rồi quay lại đây.</p> : (
          <ul className="border-t border-foreground/50 text-sm">
            {wrong.map((c) => (
              <li key={c.chapterTag} className="flex items-center gap-3 border-b border-border py-2">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{c.chapterTag}</span>
                <span className={cn('shrink-0 tabular-nums', c.accuracy < 0.5 && 'font-bold text-destructive')}>sai {c.total - c.correct} trên {c.total}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>
      <Block title="Lỗi chưa sửa, sai vì đâu">
        {causes.length === 0 ? <p className="text-sm text-muted-foreground">Sổ lỗi sai không còn lỗi nào chưa sửa.</p> : (
          <ul className="border-t border-foreground/50 text-sm">
            {causes.map((c) => (
              <li key={c.value} className="flex items-center gap-3 border-b border-border py-2">
                <span className="w-[min(8rem,45%)] shrink-0">{c.label}</span>
                <span className="min-w-0 flex-1"><Tally count={c.count} /></span>
                <span className="tabular-nums">{c.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </div>
  )
}
