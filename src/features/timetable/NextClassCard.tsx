/**
 * Thẻ "Tiết tiếp theo" nằm trong khu vực Hôm nay (SubjectsPage):
 * hiển thị tiết đang diễn ra / sắp tới + 1 chạm mở ngay Split Reader kèm khởi động Focus Studio cho đúng môn đó.
 */
import { Link, useNavigate } from 'react-router'
import { BookOpenText, CalendarDays, Clock, Headphones, MapPin } from 'lucide-react'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { cn } from '@/lib/cn'
import type { Subject, TimetableSlot } from '@/types/domain'
import { findNextClassSlot, formatNextClassLabel, weekdayLabel } from './lib/timetable'

interface Props {
  slots: TimetableSlot[]
  subjects: Subject[]
  now: Date
}

export function NextClassCard({ slots, subjects, now }: Props) {
  const navigate = useNavigate()
  const docs = useLocalDocuments()
  const next = findNextClassSlot(slots, now)

  if (!next) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-background/50 px-3 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="size-3.5" aria-hidden /> Chưa có thời khóa biểu tuần.
        </span>
        <Link to="/timetable" className="font-medium text-primary hover:underline">
          Thiết lập thời khóa biểu
        </Link>
      </div>
    )
  }

  const subject = next.slot.subjectId ? subjects.find((s) => s.id === next.slot.subjectId) ?? null : null

  const launchStudy = () => {
    const focus = useFocusStore.getState()
    if (subject) focus.setSubject(subject.id)
    if (focus.timer.status === 'idle') focus.start()

    const matchingDoc = subject ? docs.data?.find((d) => d.subjectId === subject.id) : null
    if (matchingDoc) {
      void navigate(`/reader?doc=${encodeURIComponent(matchingDoc.id)}`)
    } else if (subject) {
      void navigate(`/reader?subject=${encodeURIComponent(subject.id)}`)
    } else {
      void navigate('/reader')
    }
  }

  const launchFocusOnly = () => {
    const focus = useFocusStore.getState()
    if (subject) focus.setSubject(subject.id)
    if (focus.timer.status === 'idle') focus.start()
    void navigate('/focus')
  }

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-background/60 p-3">
      {subject && <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: subject.colorHex }} />}
      <div className="flex flex-wrap items-center gap-3 pl-1">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium',
                next.status === 'ongoing'
                  ? 'bg-success/15 text-success'
                  : next.status === 'today'
                    ? 'bg-primary/15 text-primary'
                    : 'bg-secondary text-muted-foreground',
              )}
            >
              <Clock className="size-3" aria-hidden />
              {next.status === 'ongoing' ? 'Đang học' : 'Tiết tiếp theo'} · {formatNextClassLabel(next)}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {weekdayLabel(next.slot.dayOfWeek)} · {next.slot.startTime}–{next.slot.endTime}
            </span>
            {next.slot.room && (
              <span className="inline-flex items-center gap-0.5 text-muted-foreground">
                <MapPin className="size-3" aria-hidden /> {next.slot.room}
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-sm font-medium text-foreground">
            {next.slot.title}
            {subject?.code ? <span className="ml-1.5 font-mono text-xs text-muted-foreground">{subject.code}</span> : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={launchStudy}
            className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
            title="Mở Split Reader của môn này và bật đồng hồ Focus Dock"
          >
            <BookOpenText className="size-3.5" aria-hidden /> Vào Reader + Focus
          </button>
          <button
            type="button"
            onClick={launchFocusOnly}
            className="pressable inline-flex min-h-9 items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
            title="Mở Focus Studio cho môn này"
          >
            <Headphones className="size-3.5" aria-hidden /> Focus
          </button>
          <Link
            to="/timetable"
            className="pressable inline-flex min-h-9 items-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <CalendarDays className="size-3.5" aria-hidden /> Lịch tuần
          </Link>
        </div>
      </div>
    </div>
  )
}
