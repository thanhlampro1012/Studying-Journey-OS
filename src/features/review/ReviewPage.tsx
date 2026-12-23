/**
 * Ôn thẻ: mỗi lần một tấm bìa, lật ra xem đáp án rồi tự chấm. Phím tắt: Space hoặc Enter để lật, 1 đến 4 để chấm.
 * Lazy-load (MarkdownView kéo theo KaTeX + shiki).
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { BlankPage, FlowerStamp, PageTitle, Sheet, button } from '@/components/paper'
import { SubjectFilter } from '@/components/SubjectFilter'
import { useSubjects } from '@/features/subjects/useSubjects'
import { REVIEW_BUTTONS, formatInterval, nextSchedule } from '@/lib/sm2'
import { cn } from '@/lib/cn'
import type { ReviewCard } from '@/types/cards'
import { answer, currentCard, isComplete, reveal, startSession, type ReviewSession } from './lib/reviewSession'
import { useDueCards, useSaveReview } from './useReview'

/** Quên thì bút đỏ, càng nhớ càng xanh. */
const GRADE_INK = ['text-destructive', 'text-warning', 'text-success', 'text-primary']

export default function ReviewPage() {
  const subjects = useSubjects()
  const [subjectId, setSubjectId] = useState<string | null>(null)
  const [sessionKey, setSessionKey] = useState(0)
  const due = useDueCards(subjectId, sessionKey)

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle actions={<SubjectFilter value={subjectId} onChange={setSubjectId} />}>Ôn thẻ</PageTitle>
      {due.isPending && <p className="text-sm text-muted-foreground">Đang lấy thẻ đến hạn…</p>}
      {due.isError && <p role="alert" className="text-sm text-destructive">Không tải được thẻ: {due.error.message}</p>}
      {due.data && (
        <Session
          key={`${subjectId ?? 'all'}-${sessionKey}`}
          cards={due.data}
          subjectName={(id) => subjects.data?.find((s) => s.id === id)?.name ?? null}
          onRestart={() => setSessionKey((k) => k + 1)}
        />
      )}
    </div>
  )
}

interface SessionProps {
  cards: ReviewCard[]
  subjectName: (id: string | null) => string | null
  onRestart: () => void
}

function Session({ cards, subjectName, onRestart }: SessionProps) {
  const [session, setSession] = useState<ReviewSession>(() => startSession(cards))
  const save = useSaveReview()
  const card = currentCard(session)

  const grade = (index: number) => {
    const choice = REVIEW_BUTTONS[index]
    if (!choice) return
    const outcome = answer(session, choice.grade, new Date())
    if (!outcome) return
    setSession(outcome.session)
    save.mutate(outcome.updated)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.ctrlKey || e.altKey || e.metaKey || (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if ((e.key === ' ' || e.key === 'Enter') && !session.revealed) {
        e.preventDefault()
        setSession(reveal)
      } else if (session.revealed && /^[1-4]$/.test(e.key)) {
        e.preventDefault()
        grade(Number(e.key) - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (session.total === 0) return <NothingDue />
  if (!card || isComplete(session)) return <Summary session={session} onRestart={onRestart} />

  const subject = subjectName(card.subjectId)
  const isNew = card.repetitions === 0 && card.lastReviewedAt === null
  const left = session.total - session.finished
  return (
    <div>
      <p className="mb-5 flex items-baseline justify-between gap-3 text-sm">
        <span>
          Còn <strong className="tabular-nums">{left} thẻ</strong>
          {isNew && <span className="text-muted-foreground">, thẻ này mới gặp lần đầu</span>}
        </span>
        {save.isError && <span role="alert" className="text-destructive">Chưa lưu được, đang thử lại</span>}
      </p>

      <div className="relative">
        {/* Xấp thẻ phía sau, vơi dần khi ôn */}
        {left > 2 && <span className="absolute inset-0 -translate-y-2 rotate-[1.2deg] rounded-md border border-border bg-card shadow-sheet" aria-hidden />}
        {left > 1 && <span className="absolute inset-0 -translate-y-1 -rotate-[0.8deg] rounded-md border border-border bg-card shadow-sheet" aria-hidden />}
        <article key={`${card.id}-${session.revealed}`} className={cn('relative flex min-h-72 flex-col rounded-md border border-border bg-card shadow-soft', session.revealed ? 'flip-in' : 'animate-enter')} aria-live="polite">
          <header className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 border-b-2 border-margin-line px-5 py-1.5 text-sm text-muted-foreground">
            <span>{subject ?? 'Không ghi môn'}</span>
            {card.sourceType === 'flashcard' && card.sourceRefId && (
              <Link to={`/reader?note=${encodeURIComponent(card.sourceRefId)}`} className="text-primary underline underline-offset-4">Mở trang ghi chú</Link>
            )}
            {card.sourceType === 'pdf_capture' && card.sourceRefId && (
              <Link to={`/reader?doc=${card.sourceRefId}${card.sourcePage ? `&page=${card.sourcePage}` : ''}`} className="text-primary underline underline-offset-4">
                {card.sourcePage ? `Xem trang ${card.sourcePage} trong tài liệu` : 'Mở tài liệu'}
              </Link>
            )}
          </header>
          {session.revealed ? (
            <div className="flex-1 px-5 py-4">
              <div className="text-sm text-muted-foreground"><MarkdownView markdown={card.frontMd} /></div>
              <div className="mt-4 border-t border-dashed border-edge pt-4 text-lg"><MarkdownView markdown={card.backMd} /></div>
            </div>
          ) : (
            <button type="button" onClick={() => setSession(reveal)} aria-label="Lật thẻ" className="grid flex-1 cursor-pointer place-items-center px-6 py-8 text-center text-xl font-semibold">
              <MarkdownView markdown={card.frontMd} />
            </button>
          )}
        </article>
      </div>

      {session.revealed ? (
        <div className="mt-5" role="group" aria-label="Bạn nhớ thẻ này thế nào">
          <div className="grid grid-cols-4 divide-x divide-border overflow-hidden rounded-md border border-edge bg-card">
            {REVIEW_BUTTONS.map((b, i) => (
              <button key={b.grade} type="button" title={`Phím ${b.key}`} onClick={() => grade(i)} className="min-h-14 px-1 py-2 hover:bg-secondary">
                <span className={cn('block font-bold', GRADE_INK[i])}>{b.label}</span>
                <span className="block text-xs text-muted-foreground">{formatInterval(nextSchedule(card, b.grade).intervalDays)}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Số ngày là lần gặp lại thẻ này. Quên thì thẻ quay lại ngay cuối xấp.</p>
        </div>
      ) : (
        <button type="button" onClick={() => setSession(reveal)} title="Phím cách" className={cn(button.main, 'mt-5 min-h-12 w-full text-base')}>Lật xem đáp án</button>
      )}
    </div>
  )
}

function Summary({ session, onRestart }: { session: ReviewSession; onRestart: () => void }) {
  const { again } = session.tally
  return (
    <Sheet className="ruled border-l-2 border-l-margin-line px-6 pb-6 leading-9">
      <div className="flex items-center justify-between gap-4 pt-9">
        <h2 className="hand text-xl leading-9 text-primary">Ôn xong {session.total} thẻ</h2>
        <FlowerStamp className="size-14 -rotate-12" />
      </div>
      <p>{again === 0 ? 'Không quên thẻ nào.' : `Có ${again} lần quên, mấy thẻ đó mai gặp lại.`} Các thẻ khác đã được hẹn ngày ôn tiếp.</p>
      <div className="mt-9 flex flex-wrap gap-2 leading-normal">
        <Link to="/" className={button.main}>Về bàn học</Link>
        <button type="button" onClick={onRestart} className={button.quiet}>Xem còn thẻ nào không</button>
      </div>
    </Sheet>
  )
}

function NothingDue() {
  return (
    <BlankPage title="Hôm nay hết thẻ rồi" action={<Link to="/reader" className={button.plain}>Mở Đọc và ghi</Link>}>
      <p>Muốn thêm thẻ: bôi đen một câu trong tài liệu rồi bấm Alt N, hoặc chọn “Làm thẻ ôn” ở một lỗi sai.</p>
    </BlankPage>
  )
}
