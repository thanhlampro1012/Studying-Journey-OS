/** Tờ giấy thi kẻ sẵn: họ tên, môn, thời gian làm bài, ô điểm và ô lời phê. */
import type { ReactNode } from 'react'
import { useProfile, useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'

interface Props {
  title: string
  subjectId: string | null
  minutes?: number | undefined
  date?: string | undefined
  score?: string | undefined
  note?: string | undefined
  children?: ReactNode
}

export function ExamPaper({ title, subjectId, minutes, date, score, note, children }: Props) {
  const profile = useProfile()
  const subjects = useSubjects()
  const subject = subjects.data?.find((s) => s.id === subjectId)?.name
  return (
    <section className="border border-border bg-card px-5 pb-6 pt-5 shadow-sheet sm:px-8">
      <h1 className="text-center text-xl font-bold [text-wrap:balance] sm:text-2xl">{title}</h1>
      <dl className="mx-auto mt-4 grid max-w-xl gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Line label="Họ và tên" hand>{profile.data?.displayName}</Line>
        <Line label="Môn">{subject}</Line>
        {minutes !== undefined && <Line label="Thời gian làm bài">{minutes} phút</Line>}
        {date && <Line label="Ngày">{date}</Line>}
      </dl>
      <div className="mt-5 grid grid-cols-[min(7rem,38%)_minmax(0,1fr)] border border-foreground/70 sm:grid-cols-[10rem_1fr]">
        <div className="border-r border-foreground/70">
          <p className="border-b border-foreground/70 py-1 text-center text-sm font-semibold">Điểm</p>
          <div className="grid h-28 place-items-center">{score && <Score value={score} />}</div>
        </div>
        <div className="min-w-0">
          <p className="border-b border-foreground/70 py-1 text-center text-sm font-semibold">Lời phê</p>
          {note && <p className="hand px-4 py-2 text-base leading-8 text-destructive sm:text-lg sm:leading-9">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function Line({ label, hand, children }: { label: string; hand?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="shrink-0">{label}:</dt>
      <dd className={cn('min-w-0 flex-1 truncate border-b border-dotted border-foreground/60 px-1', hand ? 'hand text-base text-primary' : 'font-semibold')}>{children || '\u00a0'}</dd>
    </div>
  )
}

/** Điểm viết tay mực đỏ, khoanh một vòng bút như khi trả bài. */
export function Score({ value, small }: { value: string; small?: boolean }) {
  return (
    <span className={cn('relative grid place-items-center text-destructive', small ? 'h-11 w-14' : 'h-24 w-28')}>
      <span className={cn('hand font-normal leading-none', small ? 'text-lg' : 'text-[2.5rem]')}>{value}</span>
      <svg viewBox="0 0 120 100" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" stroke="currentColor" strokeWidth={small ? 5 : 3.2} strokeLinecap="round" aria-hidden>
        <path pathLength="1" className="pen-draw" d="M84 11C60 1 18 10 10 42c-7 29 20 49 52 49 33 0 53-20 49-47C107 20 78 6 46 10" />
      </svg>
    </span>
  )
}
