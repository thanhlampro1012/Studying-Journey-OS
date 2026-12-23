/** Một môn học: quyển vở bên trái, tình hình môn bên phải. */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { FolderOpen, Pencil } from 'lucide-react'
import { button } from '@/components/paper'
import { scoreOutOfTen } from '@/features/exam/lib/teacherNote'
import type { Readiness } from '@/lib/readiness'
import { cn } from '@/lib/cn'
import type { Subject } from '@/types/domain'
import { NotebookCover } from './NotebookCover'
import { computeDailyPace, paceMessage, type PaceStatus } from './lib/dailyPacer'
import { driveFolderUrl } from './lib/driveFolder'
import { chapterProgressPct, examCountdownLabel, examUrgency, type ExamUrgency } from './lib/examCountdown'

const urgencyStyle: Record<ExamUrgency, string> = {
  none: 'text-muted-foreground',
  calm: '',
  soon: '',
  critical: 'font-semibold text-destructive',
  today: 'font-semibold text-destructive',
  past: 'text-muted-foreground',
}
const paceStyle: Partial<Record<PaceStatus, string>> = { done: 'text-success', review: 'text-warning', heavy: 'text-warning' }
const readinessTone = { low: 'text-destructive', medium: 'text-warning', high: 'text-success' } as const
/** Nhiều chương hơn nữa thì ô quá vụn, chuyển sang một vạch dài. */
const MAX_BOXES = 30

interface Props {
  subject: Subject
  openMistakes: number
  now: Date
  onEdit: () => void
  onCompleteChapter: () => void
  /** Độ sẵn sàng đi thi (tính ở trang cha để dùng chung dữ liệu thi thử / thẻ). */
  readiness?: Readiness
  children?: ReactNode
}

export function SubjectCard({ subject, openMistakes, now, onEdit, onCompleteChapter, readiness, children }: Props) {
  const pace = computeDailyPace(subject, now)
  const allDone = subject.completedChapters >= subject.targetChapters

  return (
    <article className="group relative grid h-full grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 rounded-md border border-border bg-card p-4 shadow-sheet sm:grid-rows-[auto_1fr]">
      <NotebookCover subject={subject} className="-ml-1 -mt-7 w-24 self-start transition-transform duration-300 ease-out-soft group-hover:-rotate-2 sm:row-span-2 sm:w-28" />
      <header className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-snug [overflow-wrap:anywhere]">{subject.name}</h3>
            <p className={cn('text-sm', urgencyStyle[examUrgency(subject.examDate, now)])}>
              {subject.examDate && `Thi ${new Date(`${subject.examDate}T00:00:00`).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}, `}
              {subject.examDate ? examCountdownLabel(subject.examDate, now).toLocaleLowerCase('vi') : examCountdownLabel(null, now)}
            </p>
          </div>
          {subject.driveFolderId && (
            <a href={driveFolderUrl(subject.driveFolderId)} target="_blank" rel="noopener noreferrer" aria-label={`Mở folder Google Drive môn ${subject.name} (tab mới)`} title="Mở folder Google Drive" className="press-icon grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
              <FolderOpen className="size-4" aria-hidden />
            </a>
          )}
          <button type="button" onClick={onEdit} aria-label={`Sửa môn ${subject.name}`} title="Sửa môn" className="press-icon grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
            <Pencil className="size-4" aria-hidden />
          </button>
      </header>

      <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
        {subject.targetChapters > 0 && (
          <div className="mt-3">
            <Chapters subject={subject} />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
              <p className={cn('min-w-0 flex-[1_1_9rem] text-sm text-muted-foreground', paceStyle[pace.status])}>{paceMessage(pace)}</p>
              {!allDone && (
                <button type="button" onClick={onCompleteChapter} className={cn(button.quiet, '-mr-2 shrink-0')} aria-label={`Đánh dấu học xong thêm 1 chương môn ${subject.name}`}>
                  Xong chương {subject.completedChapters + 1}
                </button>
              )}
            </div>
          </div>
        )}

        {readiness && (
          <Link to="/analytics" className="mt-2 block text-sm hover:underline">
            {readiness.level === null ? (
              <>Chưa tính được điểm sẵn sàng. <span className="text-muted-foreground">{readiness.advice}</span></>
            ) : (
              <>Sẵn sàng đi thi <strong className={cn('tabular-nums', readinessTone[readiness.level])}>{scoreOutOfTen(readiness.score ?? 0)} điểm</strong>. <span className="text-muted-foreground">{readiness.advice}</span></>
            )}
          </Link>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Link className={cn(button.plain, 'pressable')} to={`/exam?compose=${encodeURIComponent(subject.id)}`}>Soạn đề ôn tập</Link>
          {openMistakes > 0 && (
            <Link className={cn(button.plain, 'pressable')} to={`/mistakes?subject=${encodeURIComponent(subject.id)}`}>
              Ôn {openMistakes} lỗi sai<span className="sr-only"> môn {subject.name}</span>
            </Link>
          )}
        </div>
        {children}
      </div>
    </article>
  )
}

/** Mỗi chương là một ô vở, học xong thì tô kín. */
function Chapters({ subject }: { subject: Subject }) {
  const { completedChapters: done, targetChapters: total, colorHex } = subject
  const progress = chapterProgressPct(done, total)
  return (
    <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${done} trên ${total} chương`} aria-label={`Tiến độ ${subject.name}`} className="flex min-w-32 flex-1 items-center gap-2">
      {total <= MAX_BOXES ? (
        <span className="flex flex-wrap gap-[3px]">
          {Array.from({ length: total }, (_, i) => (
            <span key={`${i}-${i < done}`} className={cn('size-4 rounded-[2px] border', i < done ? 'animate-pop border-transparent' : 'border-edge')} style={i < done ? { backgroundColor: `color-mix(in oklab, ${colorHex} 82%, var(--foreground))` } : undefined} />
          ))}
        </span>
      ) : (
        <span className="h-3 flex-1 overflow-hidden rounded-[2px] border border-edge">
          <span className="block h-full transition-[width]" style={{ width: `${progress}%`, backgroundColor: colorHex }} />
        </span>
      )}
      <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{done}/{total}</span>
    </div>
  )
}
