/**
 * Bài thi đã chấm: điểm, lời phê, chỗ yếu và từng câu. Đọc hoàn toàn từ snapshot bất biến của lượt thi,
 * nên vẫn đúng kể cả khi đề gốc đã bị sửa hay xóa.
 */
import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { button } from '@/components/paper'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { cn } from '@/lib/cn'
import type { ExamQuestion, QuestionResult } from '@/types/exam'
import { correctAnswerText, isAnswered, postMortem } from './lib/examGrader'
import { scoreOutOfTen, spokenSeconds, teacherNote } from './lib/teacherNote'
import { ExamPaper } from './ExamPaper'
import { useAttempt, useAttempts } from './useExams'

export default function ExamResultPage() {
  const { attemptId } = useParams()
  const [params] = useSearchParams()
  const attempt = useAttempt(attemptId)
  const a = attempt.data
  const earlier = useAttempts({ bankId: a?.bankId ?? '', limit: 20 })
  const pm = useMemo(() => (a ? postMortem(a.snapshot.questions, a.snapshot.results) : null), [a])

  if (attempt.isPending) return <p className="text-sm text-muted-foreground">Đang tải kết quả…</p>
  if (!a || !pm) return <p className="text-sm text-destructive">Không tìm thấy lượt thi. <Link to="/exam" className="underline">Về Thi thử</Link></p>

  const added = Number(params.get('added') ?? 0)
  const byId = new Map(a.snapshot.questions.map((q) => [q.id, q]))
  const previous = earlier.data?.filter((x) => x.completedAt < a.completedAt).sort((x, y) => y.completedAt.localeCompare(x.completedAt))[0]?.scorePct ?? null

  return (
    <div className="mx-auto max-w-3xl">
      <ExamPaper
        title={a.snapshot.bankTitle}
        subjectId={a.subjectId}
        date={new Date(a.completedAt).toLocaleDateString('vi-VN')}
        score={scoreOutOfTen(a.scorePct)}
        note={teacherNote(a, previous)}
      >
        <p className="mt-5">
          Đúng {a.correctCount} trên {a.totalQuestions} câu, làm trong {spokenSeconds(a.durationSeconds)}
          {a.mode === 'boss_fight' && ', thi như thật'}
          {a.tabSwitchWarnings > 0 && <span className="text-destructive">, rời phòng {a.tabSwitchWarnings} lần</span>}.
          {added > 0 && <> {added} câu sai đã vào <Link to="/mistakes" className="font-semibold text-primary underline underline-offset-4">sổ lỗi sai</Link>.</>}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {a.bankId && <Link to={`/exam/${a.bankId}${a.mode === 'boss_fight' ? '?mode=boss' : ''}`} className={button.main}>Làm lại đề này</Link>}
          <Link to="/exam" className={button.plain}>Chọn đề khác</Link>
        </div>
      </ExamPaper>

      {pm.byChapter.length > 1 && (
        <section className="mt-8" aria-labelledby="by-chapter">
          <h2 id="by-chapter" className="text-lg font-bold">Yếu ở phần nào</h2>
          <ul className="mt-2 border-t border-foreground/50">
            {pm.byChapter.map((c) => (
              <li key={c.chapterTag} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border py-2">
                <span className="min-w-[min(10rem,100%)] flex-1">{c.chapterTag}</span>
                <span className="flex flex-wrap gap-1" aria-hidden>
                  {Array.from({ length: c.total }, (_, i) => <Mark key={i} right={i < c.correct} className="size-4" />)}
                </span>
                <span className="w-20 text-right text-sm tabular-nums text-muted-foreground">đúng {c.correct}/{c.total}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className="mt-8 text-lg font-bold">Bài làm</h2>
      <ol className="mt-2 border border-border bg-card shadow-sheet">
        {a.snapshot.results.map((r, i) => {
          const q = byId.get(r.questionId)
          return q ? <ReviewItem key={r.questionId} index={i} question={q} result={r} /> : null
        })}
      </ol>
    </div>
  )
}

/** Dấu chấm bài bằng bút đỏ: đúng thì phẩy một nét, sai thì gạch chéo. */
function Mark({ right, className }: { right: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn(right ? 'text-success' : 'text-destructive', className)} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={right ? 'Đúng' : 'Sai'}>
      <path d={right ? 'M3 13l6 7L22 3' : 'M5 5 19 19M19 5 5 19'} />
    </svg>
  )
}

function ReviewItem({ index, question: q, result: r }: { index: number; question: ExamQuestion; result: QuestionResult }) {
  const mine = !isAnswered(r.answer)
    ? 'bỏ trống'
    : q.questionType === 'single_choice' && typeof r.answer === 'number'
      ? q.options[r.answer] ?? '?'
      : q.questionType === 'multi_choice' && Array.isArray(r.answer)
        ? r.answer.map((i) => q.options[i] ?? '?').join('; ')
        : String(r.answer)
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-b border-border px-4 py-4 last:border-b-0 sm:px-6">
      <Mark right={r.correct} className="size-7" />
      <div className="min-w-0">
        <p className="mb-1 text-sm">
          <strong>Câu {index + 1}</strong> <span className="text-muted-foreground">{q.chapterTag}, {spokenSeconds(r.seconds)}{r.flagged && ', có phân vân'}</span>
        </p>
        <MarkdownView markdown={q.promptMd} />
        {q.questionType !== 'essay' && (
          <div className="mt-2 text-sm">
            <p>Bạn trả lời: <span className={cn('font-semibold', !r.correct && 'text-destructive line-through decoration-2')}>{mine}</span></p>
            {!r.correct && <p>Đáp án: <span className="font-semibold text-success">{correctAnswerText(q)}</span></p>}
          </div>
        )}
        {q.explanationMd && <div className="mt-3 border-l-2 border-margin-line pl-4 text-sm"><MarkdownView markdown={q.explanationMd} /></div>}
      </div>
    </li>
  )
}
