/** Readiness Score từng môn: điểm tổng + 3 thành phần (thanh đo) + lời khuyên cụ thể. */
import { READINESS_LABEL, READINESS_WEIGHTS, type ReadinessLevel, type ReadinessPart } from '@/lib/readiness'
import { cn } from '@/lib/cn'
import type { SubjectReadiness } from './useAnalytics'

const LEVEL: Record<ReadinessLevel, { label: string; tone: string }> = {
  low: { label: 'Chưa sẵn sàng', tone: 'text-destructive' },
  medium: { label: 'Đang tiến bộ', tone: 'text-warning' },
  high: { label: 'Sẵn sàng', tone: 'text-success' },
}
const PARTS: ReadinessPart[] = ['coverage', 'exam', 'stability']

export function ReadinessPanel({ items }: { items: SubjectReadiness[] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Thêm môn học để tính độ sẵn sàng đi thi.</p>
  return (
    <ul className="stagger divide-y divide-border">
      {items.map(({ subject, readiness: r }) => (
        <li key={subject.id} className="grid gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[12rem_1fr]">
          <div className="flex items-start gap-3">
            <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject.colorHex }} aria-hidden />
            <div className="min-w-0">
              <p className="truncate font-medium">{subject.name}</p>
              <p className="text-xs text-muted-foreground">
                {r.daysLeft === null ? 'Chưa có lịch thi' : r.daysLeft < 0 ? 'Đã thi' : r.daysLeft === 0 ? 'Thi hôm nay' : `Còn ${r.daysLeft} ngày`}
              </p>
              {r.level === null ? <p className="mt-1 text-sm">Chưa đủ dữ liệu đánh giá</p> : <p className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums">{r.score}</span>
                <span className="text-xs text-muted-foreground">/ 100</span>
                <span className={cn('text-xs font-medium', LEVEL[r.level].tone)}>{LEVEL[r.level].label}</span>
              </p>}
            </div>
          </div>
          <div className="space-y-1.5">
            {PARTS.filter((p) => p !== 'coverage' || subject.targetChapters > 0).map((p) => {
              const v = r.parts[p]
              return (
                <div key={p} className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-2 text-xs">
                  <span className="text-muted-foreground">
                    {READINESS_LABEL[p]} <span className="opacity-60">×{(READINESS_WEIGHTS[p] / (subject.targetChapters ? 1 : 1 - READINESS_WEIGHTS.coverage)).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</span>
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                    <span className="block h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(v ?? 0) * 100}%` }} />
                  </span>
                  <span className={cn('text-right tabular-nums', v === null && 'text-muted-foreground')}>{v === null ? 'chưa có' : `${Math.round(v * 100)}%`}</span>
                </div>
              )
            })}
            <p className="pt-1 text-xs text-foreground/80">{r.advice}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
