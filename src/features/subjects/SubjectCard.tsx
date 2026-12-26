import { Link } from 'react-router'
import { CalendarClock, FolderOpen, Gauge, Pencil, Plus, Target } from 'lucide-react'
import type { Readiness } from '@/lib/readiness'
import { cn } from '@/lib/cn'
import type { Subject } from '@/types/domain'
import { computeDailyPace, paceMessage, type PaceStatus } from './lib/dailyPacer'
import { driveFolderUrl } from './lib/driveFolder'
import {
  chapterProgressPct,
  examCountdownLabel,
  examUrgency,
  type ExamUrgency,
} from './lib/examCountdown'

const urgencyStyle: Record<ExamUrgency, string> = {
  none: 'text-muted-foreground',
  calm: 'text-muted-foreground',
  soon: 'text-warning',
  critical: 'text-warning font-semibold',
  today: 'text-destructive font-semibold',
  past: 'text-muted-foreground line-through',
}

const paceStyle: Record<PaceStatus, string> = {
  no_exam: 'text-muted-foreground',
  past: 'text-muted-foreground',
  done: 'text-success',
  review: 'text-warning',
  on_track: 'text-foreground',
  heavy: 'text-warning',
}

interface Props {
  subject: Subject
  /** XP thật tính từ tiến độ (chương, phiên tập trung, ôn thẻ, thi thử). */
  xp?: number
  openMistakes: number
  now: Date
  completingChapter?: boolean
  onEdit: () => void
  onCompleteChapter: () => void
  /** Độ sẵn sàng đi thi (tính ở trang cha để dùng chung dữ liệu thi thử / thẻ). */
  readiness?: Readiness
}

const readinessTone = { low: 'text-destructive', medium: 'text-warning', high: 'text-success' } as const

export function SubjectCard({ subject, xp, openMistakes, now, completingChapter = false, onEdit, onCompleteChapter, readiness }: Props) {
  const progress = chapterProgressPct(subject.completedChapters, subject.targetChapters)
  const urgency = examUrgency(subject.examDate, now)
  const pace = computeDailyPace(subject, now)
  const allDone = subject.completedChapters >= subject.targetChapters
  const displayXp = xp ?? subject.xp

  return (
    <article className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: subject.colorHex }} />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {subject.code && <p className="font-mono text-xs tracking-wide text-muted-foreground">{subject.code}</p>}
          <h3 className="mt-0.5 text-base font-semibold text-card-foreground [overflow-wrap:anywhere]">{subject.name}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span
            className="flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs tabular-nums text-secondary-foreground"
            title="Điểm kinh nghiệm tích lũy từ chương đã học, phút tập trung, thẻ SM-2 và bài thi thử"
          >
            {displayXp.toLocaleString('vi-VN')} XP
          </span>
          {subject.driveFolderId && (
            <a
              href={driveFolderUrl(subject.driveFolderId)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Mở folder Google Drive môn ${subject.name} (tab mới)`}
              title="Mở folder Google Drive"
              className="press-icon rounded-md p-1.5 text-muted-foreground opacity-60 transition hover:bg-secondary hover:text-foreground group-hover:opacity-100"
            >
              <FolderOpen className="size-4" />
            </a>
          )}
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Sửa môn ${subject.name}`}
            className="rounded-md p-1.5 text-muted-foreground opacity-60 transition hover:bg-secondary hover:text-foreground group-hover:opacity-100"
          >
            <Pencil className="size-4" />
          </button>
        </div>
      </header>

      {subject.targetChapters > 0 && <>
        <div className="mt-5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between text-xs text-muted-foreground">
            <span>
              Chương {subject.completedChapters}/{subject.targetChapters} · {progress}%
            </span>
            <button
              type="button"
              onClick={onCompleteChapter}
              disabled={allDone || completingChapter}
              className="flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium text-foreground transition hover:bg-secondary disabled:invisible"
              aria-label={`Đánh dấu học xong thêm 1 chương môn ${subject.name}`}
            >
              <Plus className="size-3.5" aria-hidden /> 1 chương
            </button>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Tiến độ ${subject.name}`}
          >
            <div className="h-full rounded-full transition-[width]" style={{ width: `${progress}%`, backgroundColor: subject.colorHex }} />
          </div>
        </div>

        <p className={cn('mt-4 flex items-center gap-1.5 text-sm', paceStyle[pace.status])}>
          <Target className="size-4 shrink-0" aria-hidden />
          {paceMessage(pace)}
        </p>
      </>}
      <p className={cn('mt-1.5 flex items-center gap-1.5 text-sm', urgencyStyle[urgency])}>
        <CalendarClock className="size-4 shrink-0" aria-hidden />
        {examCountdownLabel(subject.examDate, now)}
        {subject.examDate && (
          <span className="text-xs font-normal text-muted-foreground no-underline">
            · {new Date(`${subject.examDate}T00:00:00`).toLocaleDateString('vi-VN')}
          </span>
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-sm font-medium">
        <Link className="pressable inline-flex min-h-11 items-center rounded-md bg-secondary px-3 py-2 hover:underline" to={`/exam?compose=${encodeURIComponent(subject.id)}`}>
          Soạn đề ôn tập
        </Link>
        {openMistakes > 0 && (
          <Link
            className="pressable inline-flex min-h-11 items-center rounded-md border border-border px-3 py-2 hover:bg-secondary"
            to={`/mistakes?subject=${encodeURIComponent(subject.id)}`}
          >
            Ôn {openMistakes} lỗi sai<span className="sr-only"> môn {subject.name}</span>
          </Link>
        )}
      </div>
      {readiness && (
        <Link
          to="/analytics"
          className="pressable mt-3 flex items-center gap-1.5 rounded-md border-t border-border pt-3 text-sm hover:text-foreground"
          title={readiness.advice}
        >
          <Gauge className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>
            {readiness.level === null ? 'Chưa đủ dữ liệu đánh giá' : <>Sẵn sàng đi thi <strong className={cn('tabular-nums', readinessTone[readiness.level])}>{readiness.score}/100</strong></>}
          </span>
          <span className="ml-auto truncate text-xs text-muted-foreground">{readiness.advice}</span>
        </Link>
      )}
    </article>
  )
}
