/** Thời khoá biểu cả tuần: bảng theo giờ trên máy tính, danh sách theo ngày trên điện thoại. In được ra giấy. */
import { useState, type CSSProperties } from 'react'
import { PageTitle, button } from '@/components/paper'
import { useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import { weekdayOf } from '@/lib/viLine'
import type { Subject } from '@/types/domain'
import { LessonDialog } from './LessonDialog'
import { LessonLine } from './LessonLine'
import { DAYS, clashes, dayLanes, hourSpan, lessonKey, minutesOf, spoken, type PlacedLesson } from './lib/timetable'
import { useLessonActions } from './useLessons'

/** Chiều cao một giờ trên bảng (rem). */
const HOUR = 3.5
const at = (minutes: number, from: number) => `${((minutes - from * 60) / 60) * HOUR}rem`

export default function TimetablePage() {
  const subjects = useSubjects()
  const list = subjects.data ?? []
  const actions = useLessonActions(list)
  const [editing, setEditing] = useState<PlacedLesson<Subject> | null>(null)
  const now = new Date()
  const today = weekdayOf(now)
  const { from, to } = hourSpan(list)
  const clash = clashes(list)
  const days = DAYS.filter((d) => d.day <= 5 || d.day === today || dayLanes(list, d.day).length > 0)
  const minute = now.getHours() * 60 + now.getMinutes()
  const showNow = minute >= from * 60 && minute <= to * 60

  if (subjects.isPending) return <div className="mx-auto h-72 max-w-6xl animate-pulse bg-card" aria-busy />
  return (
    <div className="print-landscape mx-auto max-w-6xl">
      <PageTitle actions={<button type="button" onClick={() => window.print()} className={button.plain}>In ra giấy</button>}>Thời khoá biểu</PageTitle>
      {subjects.isError && <p role="alert" className="mb-4 text-sm text-destructive">Không tải được môn học: {subjects.error.message}</p>}
      <LessonLine subjects={list} actions={actions} />
      {clash.size > 0 && <p role="status" className="mb-3 text-sm font-medium text-destructive print:hidden">Có {clash.size} buổi chồng giờ nhau, viền đỏ trong bảng. Bấm vào buổi để sửa.</p>}

      <div className="@container">
      <div className="flex border-foreground/60 @2xl:border @2xl:bg-card @2xl:shadow-sheet">
        <div className="hidden w-14 shrink-0 @2xl:block" aria-hidden>
          <div className="h-10 border-b border-foreground/60" />
          <div className="relative" style={{ height: `${(to - from) * HOUR}rem` }}>
            {Array.from({ length: to - from }, (_, i) => (
              <span key={i} className="absolute right-2 text-xs tabular-nums text-muted-foreground" style={{ top: `calc(${i * HOUR}rem + 0.2rem)` }}>{from + i}h</span>
            ))}
          </div>
        </div>
        <ol className="grid min-w-0 flex-1 gap-5 @2xl:grid-cols-[repeat(var(--days),minmax(0,1fr))] @2xl:gap-0" style={{ '--days': days.length } as CSSProperties}>
          {days.map((d) => (
            <li key={d.day} className={cn('min-w-0 @2xl:border-l @2xl:border-foreground/60', d.day === today && '@2xl:bg-marker/15 print:bg-transparent')}>
              <h2 className="flex h-10 items-center border-b border-foreground/60 text-base font-bold @2xl:justify-center @2xl:text-sm">
                <span className={cn(d.day === today && 'marker print:bg-none')}>{d.name}</span>
                {d.day === today && <span className="ml-2 text-sm font-medium text-muted-foreground @2xl:sr-only">hôm nay</span>}
              </h2>
              <DayColumn lessons={dayLanes(list, d.day)} from={from} to={to} clash={clash} onPick={setEditing} nowAt={d.day === today && showNow ? at(minute, from) : null} />
            </li>
          ))}
        </ol>
      </div>
      </div>
      {editing && <LessonDialog placed={editing} actions={actions} onClose={() => setEditing(null)} />}
    </div>
  )
}

interface ColumnProps {
  lessons: ReturnType<typeof dayLanes<Subject>>
  from: number
  to: number
  clash: ReadonlySet<string>
  onPick: (lesson: PlacedLesson<Subject>) => void
  nowAt: string | null
}

function DayColumn({ lessons, from, to, clash, onPick, nowAt }: ColumnProps) {
  return (
    <div
      className="relative @2xl:h-[var(--tall)] @2xl:bg-[repeating-linear-gradient(to_bottom,transparent_0_calc(var(--hour)-1px),var(--line)_calc(var(--hour)-1px)_var(--hour))]"
      style={{ '--tall': `${(to - from) * HOUR}rem`, '--hour': `${HOUR}rem` } as CSSProperties}
    >
      {lessons.length === 0 && <p className="py-2 text-sm text-muted-foreground @2xl:sr-only">Không có tiết</p>}
      <ul>
        {lessons.map(({ placed, lane, lanes }) => {
          const { subject, lesson } = placed
          const start = minutesOf(lesson.start)
          const end = minutesOf(lesson.end)
          return (
            <li
              key={lessonKey(placed)}
              className="@2xl:absolute @2xl:left-[var(--x)] @2xl:top-[var(--y)] @2xl:h-[var(--h)] @2xl:w-[var(--w)] @2xl:p-[2px]"
              style={{ '--y': at(start, from), '--h': `${((end - start) / 60) * HOUR}rem`, '--x': `${(lane / lanes) * 100}%`, '--w': `${100 / lanes}%` } as CSSProperties}
            >
              <button
                type="button"
                onClick={() => onPick(placed)}
                className={cn('pressable flex size-full gap-3 overflow-hidden border-b border-border py-2 text-left @2xl:flex-col @2xl:justify-start @2xl:gap-0 @2xl:rounded-[3px] @2xl:border-b-0 @2xl:border-l-4 @2xl:border-l-(--c) @2xl:bg-[color-mix(in_oklab,var(--c)_18%,var(--card))] @2xl:px-1.5 @2xl:py-1 @2xl:leading-tight', clash.has(lessonKey(placed)) && '@2xl:outline-2 @2xl:-outline-offset-1 @2xl:outline-destructive')}
                style={{ '--c': subject.colorHex } as CSSProperties}
              >
                <span className="w-32 shrink-0 border-l-4 border-(--c) pl-2 text-sm tabular-nums @2xl:w-auto @2xl:border-0 @2xl:pl-0 @2xl:text-xs @2xl:leading-tight">{spoken(lesson.start)} đến {spoken(lesson.end)}</span>
                <span className="min-w-0 text-sm @2xl:block @2xl:leading-tight">
                  <span className="font-semibold [overflow-wrap:anywhere]">{subject.name}</span>
                  {lesson.room && <span className="block text-xs text-muted-foreground @2xl:leading-tight">{lesson.room}</span>}
                </span>
                {clash.has(lessonKey(placed)) && <span className="ml-auto text-xs text-destructive @2xl:sr-only">chồng giờ</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {nowAt && <span className="pointer-events-none absolute inset-x-0 hidden h-0.5 bg-destructive @2xl:block print:hidden" style={{ top: nowAt }} aria-hidden />}
    </div>
  )
}
