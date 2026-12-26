/**
 * Kết quả + Post-Mortem của một lượt thi. Đọc hoàn toàn từ snapshot bất biến của lượt thi,
 * nên vẫn đúng kể cả khi đề gốc đã bị sửa hay xóa.
 */
import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { BookOpenText, Check, Clock, Flag, RotateCcw, X } from 'lucide-react'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { buildReaderPageUrl, formatPageAnchorLabel } from '@/features/reader/lib/pageAnchor'
import { cn } from '@/lib/cn'
import type { ExamQuestion, QuestionResult } from '@/types/exam'
import { correctAnswerText, isAnswered, postMortem } from './lib/examGrader'
import { useAttempt } from './useExams'

const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}p${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)}s`)

export default function ExamResultPage() {
  const { attemptId } = useParams()
  const [params] = useSearchParams()
  const attempt = useAttempt(attemptId)
  const a = attempt.data
  const pm = useMemo(() => (a ? postMortem(a.snapshot.questions, a.snapshot.results) : null), [a])

  if (attempt.isPending) return <p className="text-sm text-muted-foreground">Đang tải kết quả…</p>
  if (!a || !pm) return <p className="text-sm text-destructive">Không tìm thấy lượt thi. <Link to="/exam" className="underline">Về Thi thử</Link></p>

  const added = Number(params.get('added') ?? 0)
  const tone = a.scorePct >= 80 ? 'text-success' : a.scorePct >= 50 ? 'text-primary' : 'text-destructive'
  const byId = new Map(a.snapshot.questions.map((q) => [q.id, q]))

  return (
    <div className="mx-auto max-w-3xl">
      <section className="rounded-xl border border-border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">{a.snapshot.bankTitle}{a.mode === 'boss_fight' ? ' · Boss Fight' : ''}</p>
        <p className={cn('mt-2 text-5xl font-bold tabular-nums', tone)}>{Math.round(a.scorePct)}%</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Đúng {a.correctCount}/{a.totalQuestions} · {fmt(a.durationSeconds)}
          {a.tabSwitchWarnings > 0 && <span className="text-destructive"> · rời tab {a.tabSwitchWarnings} lần</span>}
        </p>
        {added > 0 && (
          <p className="mt-3 text-sm">
            {added} câu sai đã vào{' '}
            <Link to="/mistakes" className="text-primary underline">
              Kho lỗi sai
            </Link>
            .
          </p>
        )}
        <div className="mt-4 flex justify-center gap-2">
          {a.bankId && (
            <Link to={`/exam/${a.bankId}${a.mode === 'boss_fight' ? '?mode=boss' : ''}`} className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-secondary">
              <RotateCcw className="size-4" aria-hidden /> Thi lại
            </Link>
          )}
          <Link to="/exam" className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-secondary">Danh sách đề</Link>
        </div>
      </section>

      <section className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Phân tích sau thi">
        <Insight title="Sa lầy (tốn thời gian mà vẫn sai)" empty="Không có câu nào — phân bổ thời gian tốt.">
          {pm.slowWrong.map((r) => (
            <li key={r.questionId}>Câu {indexOf(a.snapshot.questions, r.questionId)}: {fmt(r.seconds)} (trung vị {fmt(pm.medianSeconds)})</li>
          ))}
        </Insight>
        <Insight title="Làm vội (rất nhanh nhưng sai)" empty="Không có — bạn đọc đề cẩn thận.">
          {pm.rushedWrong.map((r) => (
            <li key={r.questionId}>Câu {indexOf(a.snapshot.questions, r.questionId)}: chỉ {fmt(r.seconds)} — đọc lại đề kỹ hơn</li>
          ))}
        </Insight>
        <div className="rounded-xl border border-border bg-card p-4 text-sm sm:col-span-2">
          <p className="mb-2 font-medium">Theo chương (yếu nhất trước)</p>
          <ul className="space-y-1.5">
            {pm.byChapter.map((c) => (
              <li key={c.chapterTag} className="flex items-center gap-3">
                <span className="w-48 truncate text-muted-foreground sm:w-64">{c.chapterTag}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                  <div className="h-full bg-primary" style={{ width: `${(c.correct / c.total) * 100}%` }} />
                </div>
                <span className="w-12 text-right tabular-nums">{c.correct}/{c.total}</span>
              </li>
            ))}
          </ul>
          {(pm.unanswered > 0 || pm.flaggedWrong > 0) && (
            <p className="mt-3 text-xs text-muted-foreground">
              {pm.unanswered > 0 && `${pm.unanswered} câu bỏ trống. `}
              {pm.flaggedWrong > 0 && `${pm.flaggedWrong} câu gắn cờ phân vân đã sai — lần sau hãy dành thời gian xem lại câu gắn cờ.`}
            </p>
          )}
        </div>
      </section>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-muted-foreground">Xem lại từng câu</h2>
      <ol className="space-y-3">
        {a.snapshot.results.map((r, i) => {
          const q = byId.get(r.questionId)
          return q ? <ReviewItem key={r.questionId} index={i} question={q} result={r} subjectId={a.subjectId} /> : null
        })}
      </ol>
    </div>
  )
}

const indexOf = (qs: ExamQuestion[], id: string) => qs.findIndex((q) => q.id === id) + 1

function Insight({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-sm">
      <p className="mb-2 font-medium">{title}</p>
      {children.length ? <ul className="space-y-1 text-muted-foreground">{children}</ul> : <p className="text-muted-foreground">{empty}</p>}
    </div>
  )
}

function ReviewItem({ index, question: q, result: r, subjectId }: { index: number; question: ExamQuestion; result: QuestionResult; subjectId: string | null }) {
  const mine = !isAnswered(r.answer)
    ? '(bỏ trống)'
    : q.questionType === 'single_choice' && typeof r.answer === 'number'
      ? q.options[r.answer] ?? '?'
      : q.questionType === 'multi_choice' && Array.isArray(r.answer)
        ? r.answer.map((i) => q.options[i] ?? '?').join(' · ')
        : String(r.answer)
  const pageUrl = buildReaderPageUrl({ docId: q.sourceDocId, page: q.sourcePage, subjectId })
  const pageLabel = formatPageAnchorLabel(q.sourcePage)
  return (
    <li className={cn('rounded-xl border bg-card p-4 text-sm', r.correct ? 'border-success/40' : 'border-destructive/40')}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {r.correct ? <Check className="size-4 text-success" aria-label="Đúng" /> : <X className="size-4 text-destructive" aria-label="Sai" />}
        <span>Câu {index + 1} · {q.chapterTag}</span>
        {r.flagged && <Flag className="size-3.5 text-primary" aria-label="Đã gắn cờ" />}
        {pageUrl && pageLabel && (
          <Link
            to={pageUrl}
            className="inline-flex items-center gap-1 rounded bg-primary/12 px-1.5 py-0.5 font-medium text-primary hover:underline"
            title="Mở đúng trang bài giảng trong Split Reader"
          >
            <BookOpenText className="size-3" aria-hidden /> {pageLabel}
          </Link>
        )}
        <span className="ml-auto flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{fmt(r.seconds)}</span>
      </div>
      <MarkdownView markdown={q.promptMd} />
      {q.questionType !== 'essay' && (
        <p className="mt-2">
          <span className="text-muted-foreground">Bạn chọn:</span> <span className={r.correct ? 'text-success' : 'text-destructive'}>{mine}</span>
          {!r.correct && <> · <span className="text-muted-foreground">Đáp án:</span> <span className="text-success">{correctAnswerText(q)}</span></>}
        </p>
      )}
      {q.explanationMd && (
        <div className="mt-2 rounded-lg bg-secondary/50 p-3">
          <MarkdownView markdown={q.explanationMd} />
        </div>
      )}
    </li>
  )
}
