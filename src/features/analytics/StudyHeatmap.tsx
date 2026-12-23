/**
 * Lịch học 53 tuần: mỗi ngày một ô vở, học càng lâu tô càng đậm. Chỉ một màu mực, từ nhạt tới đậm.
 * Tooltip dùng chung một phần tử + event delegation (không gắn 371 listener).
 */
import { useEffect, useRef, useMemo, useState, type MouseEvent } from 'react'
import { cn } from '@/lib/cn'
import { formatDuration } from './lib/wrapupCard'
import { HEAT_THRESHOLDS, type Heatmap } from './lib/studyStats'

const LEVEL_CLASS = ['border border-border bg-card', 'bg-primary/25', 'bg-primary/45', 'bg-primary/70', 'bg-primary'] as const
const WEEKDAY_LABELS = ['T2', '', 'T4', '', 'T6', '', ''] as const
const fmtDate = (key: string) => {
  const [y, m, d] = key.split('-')
  return `${d}/${m}/${y}`
}

interface Tip {
  x: number
  y: number
  text: string
}

export function StudyHeatmap({ heatmap }: { heatmap: Heatmap }) {
  const [tip, setTip] = useState<Tip | null>(null)
  const scroller = useRef<HTMLElement>(null)
  // Màn hình hẹp không đủ chỗ cho cả năm: mở ra ở mấy tháng gần đây chứ không phải năm ngoái
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [])

  // Nhãn tháng: đặt ở cột đầu tiên chứa ngày 1–7 của tháng
  const months = useMemo(
    () =>
      heatmap.weeks.map((week) => {
        const first = week[0]
        if (!first) return ''
        const [, m, d] = first.date.split('-').map(Number)
        return d !== undefined && d <= 7 ? `T${m}` : ''
      }),
    [heatmap.weeks],
  )

  // Tổng theo tháng cho bảng ẩn (trình đọc màn hình)
  const monthly = useMemo(() => {
    const map = new Map<string, number>()
    for (const w of heatmap.weeks) for (const c of w) if (!c.future) map.set(c.date.slice(0, 7), (map.get(c.date.slice(0, 7)) ?? 0) + c.minutes)
    return [...map]
  }, [heatmap.weeks])

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-date]')
    if (!cell?.dataset.date) return setTip(null)
    const box = e.currentTarget.getBoundingClientRect()
    const r = cell.getBoundingClientRect()
    const minutes = Number(cell.dataset.minutes)
    setTip({
      x: r.left - box.left + r.width / 2,
      y: r.top - box.top,
      text: `${fmtDate(cell.dataset.date)}: ${minutes ? formatDuration(minutes) : 'nghỉ'}`,
    })
  }

  return (
    <figure ref={scroller} className="overflow-x-auto">
      <div className="relative inline-block min-w-full" onMouseMove={onMove} onMouseLeave={() => setTip(null)} aria-hidden>
        <div className="ml-7 flex gap-[3px] text-xs text-muted-foreground">
          {months.map((m, i) => (
            <span key={i} className="w-[13px] shrink-0 overflow-visible whitespace-nowrap">
              {m}
            </span>
          ))}
        </div>
        <div className="mt-1 flex gap-[3px]">
          <div className="flex w-6 shrink-0 flex-col gap-[3px] text-xs leading-[13px] text-muted-foreground">
            {WEEKDAY_LABELS.map((l, i) => (
              <span key={i} className="h-[13px]">
                {l}
              </span>
            ))}
          </div>
          {heatmap.weeks.map((week, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              {week.map((c) => (
                <span
                  key={c.date}
                  data-date={c.future ? undefined : c.date}
                  data-minutes={c.minutes}
                  className={cn('size-[13px] rounded-[2px]', c.future ? 'bg-transparent' : LEVEL_CLASS[c.level], tip && 'hover:ring-1 hover:ring-foreground/50')}
                />
              ))}
            </div>
          ))}
        </div>
        {tip && (
          <span
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[3px] bg-foreground px-2 py-1 text-xs font-medium text-background"
            style={{ left: tip.x, top: tip.y - 4 }}
          >
            {tip.text}
          </span>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Mỗi ô một ngày, tô đậm là học lâu.</span>
        <span className="flex items-center gap-1" aria-hidden>
          Ít
          {LEVEL_CLASS.map((c, i) => (
            <span key={c} className={cn('size-[13px] rounded-[2px]', c)} title={i === 0 ? '0 phút' : `< ${HEAT_THRESHOLDS[i - 1] ?? '∞'} phút`} />
          ))}
          Nhiều
        </span>
      </figcaption>
      <div className="sr-only"><table>
        <caption>Số phút tự học theo tháng</caption>
        <tbody>
          {monthly.map(([month, minutes]) => (
            <tr key={month}>
              <th scope="row">{month}</th>
              <td>{minutes} phút</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  )
}
