/**
 * Phòng thi: màn hình giới thiệu -> làm bài -> (tự chấm tự luận) -> lưu lượt thi -> trang kết quả.
 * Boss Fight: toàn màn hình + cảnh báo mỗi lần rời tab (giả lập áp lực phòng thi thật).
 * Phím tắt: ← → chuyển câu, F gắn cờ, A–D chọn phương án.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Flag, Flame, TriangleAlert } from 'lucide-react'
import { useAuth } from '@/app/session/AuthProvider'
import { useRepository } from '@/app/RepositoryProvider'
import { restoreExamDraft } from './lib/examDraft'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { formatClock } from '@/features/focus-studio/lib/timer'
import { cn } from '@/lib/cn'
import type { ExamBank } from '@/types/exam'
import { QuestionView } from './QuestionView'
import { SelfGradeStep } from './SelfGradeStep'
import { gradeAttempt, isAnswered } from './lib/examGrader'
import { currentId, durationSeconds, finish, goTo, isTimeUp, recordTabSwitch, remainingMs, setAnswer, startExam, toggleFlag, toggleOption, unansweredCount, type ExamSession } from './lib/examSession'
import { useBank, useExamActions } from './useExams'

export default function ExamRunPage() {
  const { bankId } = useParams()
  const [params] = useSearchParams()
  const bank = useBank(bankId)
  const { userId } = useAuth()
  const { mode } = useRepository()
  const boss = params.get('mode') === 'boss'

  if (bank.isPending) return <p className="text-sm text-muted-foreground">Đang tải đề…</p>
  if (!bank.data) return <p className="text-sm text-destructive">Không tìm thấy đề. <Link to="/exam" className="underline">Về danh sách</Link></p>
  const draftKey = JSON.stringify(['studyos:exam', mode, mode === 'cloud' ? userId : null, bankId, boss])
  return <ExamRoom key={draftKey} bank={bank.data} boss={boss} draftKey={draftKey} />
}

function ExamRoom({ bank, boss, draftKey }: { bank: ExamBank; boss: boolean; draftKey: string }) {
  const navigate = useNavigate()
  const { submitAttempt } = useExamActions()
  const [session, setSession] = useState<ExamSession | null>(() => {
    try {
      return restoreExamDraft(sessionStorage.getItem(draftKey), bank.questions, Date.now())
    } catch {
      return null
    }
  })
  const [draftError, setDraftError] = useState(false)
  useEffect(() => {
    if (!session) return
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(session))
      setDraftError(false)
    } catch {
      setDraftError(true)
    }
  }, [session, draftKey])
  const [now, setNow] = useState(() => Date.now())
  const [warning, setWarning] = useState<string | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const saved = useRef(false) // chống lưu một lượt thi hai lần
  const running = session !== null && session.finishedAt === null
  const finished = session?.finishedAt != null

  // Boss Fight: ẩn sidebar + banner (Zen) trong lúc làm bài, xong thì trả lại như cũ
  useEffect(() => {
    if (!running || !boss) return
    const before = useFocusStore.getState().zenMode
    useFocusStore.getState().setZenMode(true)
    return () => useFocusStore.getState().setZenMode(before)
  }, [running, boss])

  // Đồng hồ hiển thị + tự nộp khi hết giờ
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      setSession((s) => (s && isTimeUp(s, t) ? finish(s, t) : s))
    }, 500)
    return () => window.clearInterval(id)
  }, [running])

  // Rời tab = vi phạm (đếm ở mọi chế độ, chỉ Boss Fight mới cảnh báo to)
  useEffect(() => {
    if (!running) return
    const onVisibility = () => {
      if (document.visibilityState !== 'hidden') return
      setSession((s) => {
        const next = s && recordTabSwitch(s)
        if (next && boss) setWarning(`Bạn vừa rời phòng thi (${next.tabSwitches} lần). Ở kỳ thi thật, việc này có thể bị coi là vi phạm quy chế.`)
        return next
      })
    }
    const onUnload = (e: BeforeUnloadEvent) => { if (draftError) e.preventDefault() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [running, boss, draftError])

  // Phím tắt trong lúc thi
  useEffect(() => {
    if (!running || !session) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.ctrlKey || e.altKey || e.metaKey || (t && ['INPUT', 'TEXTAREA'].includes(t.tagName))) return
      const q = bank.questions[session.index]
      if (!q) return
      const key = e.key.toLowerCase()
      if (key === 'arrowright') setSession((s) => s && goTo(s, s.index + 1, Date.now()))
      else if (key === 'arrowleft') setSession((s) => s && goTo(s, s.index - 1, Date.now()))
      else if (key === 'f') setSession((s) => s && toggleFlag(s, q.id))
      else if (/^[a-h]$/.test(key) && q.options.length > key.charCodeAt(0) - 97) {
        const opt = key.charCodeAt(0) - 97
        setSession((s) => s && (q.questionType === 'multi_choice' ? toggleOption(s, q.id, opt) : setAnswer(s, q.id, opt)))
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [running, session, bank.questions])

  const begin = () => {
    if (boss) void document.documentElement.requestFullscreen?.().catch(() => undefined)
    const t = Date.now()
    setNow(t)
    setSession(startExam(bank.questions, bank.timeLimitMinutes, t))
  }

  const submitNow = () => {
    if (!session) return
    const left = unansweredCount(session)
    if (left > 0 && !window.confirm(`Còn ${left} câu chưa làm. Nộp bài luôn?`)) return
    setSession(finish(session, Date.now()))
  }

  const save = useCallback(async (selfMarks: Record<string, boolean>) => {
    if (!session?.finishedAt || saved.current) return
    saved.current = true
    const graded = gradeAttempt({ questions: bank.questions, answers: session.answers, flags: session.flags, seconds: session.seconds, selfMarks })
    const result = await submitAttempt.mutateAsync({
      attemptId: session.attemptId,
      mistakeIds: session.mistakeIds,
      bankId: bank.id,
      subjectId: bank.subjectId,
      mode: boss ? 'boss_fight' : 'normal',
      scorePct: graded.scorePct,
      correctCount: graded.correctCount,
      totalQuestions: bank.questions.length,
      durationSeconds: durationSeconds(session),
      tabSwitchWarnings: session.tabSwitches,
      snapshot: { bankTitle: bank.title, questions: bank.questions, results: graded.results },
      completedAt: new Date(session.finishedAt).toISOString(),
    }).catch(() => null) // lỗi hiển thị qua submitAttempt.error
    if (!result) {
      saved.current = false // cho phép bấm lưu lại
      return
    }
    try { sessionStorage.removeItem(draftKey) } catch { /* storage có thể bị chặn */ }
    const { attempt, mistakesAdded } = result
    if (!mounted.current) return
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    void navigate(`/exam/attempts/${attempt.id}?added=${mistakesAdded}`, { replace: true })
  }, [bank, boss, draftKey, navigate, session, submitAttempt])

  // Nộp xong: câu tự luận cần tự chấm, không có thì lưu ngay
  const essays = bank.questions.filter((q) => q.questionType === 'essay')
  useEffect(() => {
    if (finished && !submitAttempt.isError && essays.length === 0) void save({})
  }, [finished, submitAttempt.isError, essays.length, save])

  if (!session) return <Intro bank={bank} boss={boss} onStart={begin} />
  if (finished) {
    if (submitAttempt.isError)
      return (
        <div className="text-sm text-destructive">
          Chưa lưu xong bài thi và lỗi sai: {submitAttempt.error.message}{' '}
          <button type="button" onClick={() => { submitAttempt.reset(); if (essays.length === 0) void save({}) }} className="underline">Thử lại</button>
        </div>
      )
    return essays.length ? <SelfGradeStep questions={essays} answers={session.answers} saving={submitAttempt.isPending} onDone={(m) => void save(m)} /> : <p className="text-sm text-muted-foreground">Đang chấm bài…</p>
  }

  const q = bank.questions[session.index]
  const left = remainingMs(session, now)
  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-0 z-10 -mx-2 mb-4 flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2 shadow-soft">
        {boss && <Flame className="size-4 text-primary" aria-label="Boss Fight" />}
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{bank.title}</span>
        {session.tabSwitches > 0 && <span className="text-xs text-destructive">Rời tab: {session.tabSwitches}</span>}
        <span className={cn('font-mono text-lg tabular-nums', left < 60_000 ? 'animate-pulse text-destructive' : left < 5 * 60_000 ? 'text-primary' : '')} aria-label="Thời gian còn lại">
          {formatClock(left)}
        </span>
        <button type="button" onClick={submitNow} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">Nộp bài</button>
      </div>

      {draftError && <p role="alert">Trình duyệt chưa lưu được bài nháp. Hãy giữ trang này mở đến khi nộp.</p>}
      {warning && (
        <button type="button" onClick={() => setWarning(null)} className="mb-3 flex w-full items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-left text-sm text-destructive" role="alert">
          <TriangleAlert className="size-4 shrink-0" aria-hidden /> {warning}
        </button>
      )}

      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="Danh sách câu">
        {bank.questions.map((x, i) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setSession((s) => s && goTo(s, i, Date.now()))}
            aria-current={i === session.index}
            aria-label={`Câu ${i + 1}${isAnswered(session.answers[x.id]) ? ', đã làm' : ''}${session.flags[x.id] ? ', gắn cờ' : ''}`}
            className={cn(
              'relative size-9 rounded-lg border text-sm tabular-nums',
              i === session.index ? 'border-primary ring-1 ring-primary' : 'border-border',
              isAnswered(session.answers[x.id]) ? 'bg-secondary text-foreground' : 'text-muted-foreground',
            )}
          >
            {i + 1}
            {session.flags[x.id] && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-primary" aria-hidden />}
          </button>
        ))}
      </nav>

      {q && (
        <article className="rounded-xl border border-border bg-card p-5">
          <QuestionView
            key={q.id}
            question={q}
            index={session.index}
            subjectId={bank.subjectId}
            answer={session.answers[q.id]}
            onAnswer={(v) => setSession((s) => s && setAnswer(s, q.id, v))}
            onToggleOption={(o) => setSession((s) => s && toggleOption(s, q.id, o))}
          />
        </article>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button type="button" onClick={() => setSession((s) => s && goTo(s, s.index - 1, Date.now()))} disabled={session.index === 0} className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40">
          <ChevronLeft className="size-4" aria-hidden /> Câu trước
        </button>
        <button type="button" onClick={() => q && setSession((s) => s && toggleFlag(s, q.id))} aria-pressed={!!(q && session.flags[q.id])} className={cn('flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm', q && session.flags[q.id] ? 'border-primary text-primary' : 'border-border')}>
          <Flag className="size-4" aria-hidden /> Phân vân <kbd className="text-[10px] opacity-60">F</kbd>
        </button>
        <span className="ml-auto text-xs text-muted-foreground">Câu {session.index + 1}/{bank.questions.length} · còn {unansweredCount(session)} câu chưa làm</span>
        <button type="button" onClick={() => setSession((s) => s && goTo(s, s.index + 1, Date.now()))} disabled={currentId(session) === bank.questions.at(-1)?.id} className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40">
          Câu sau <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

function Intro({ bank, boss, onStart }: { bank: ExamBank; boss: boolean; onStart: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-8 text-center">
      {boss ? <Flame className="mx-auto size-10 text-primary" aria-hidden /> : null}
      <h1 className="mt-2 text-xl font-semibold">{bank.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {bank.questions.length} câu · {bank.timeLimitMinutes} phút
      </p>
      {boss ? (
        <ul className="mx-auto mt-4 max-w-sm space-y-1 text-left text-sm text-muted-foreground">
          <li>Chế độ <strong className="text-foreground">Boss Fight</strong>: toàn màn hình, đồng hồ đếm ngược.</li>
          <li>Mỗi lần rời tab đều bị ghi lại và cảnh báo.</li>
          <li>Hết giờ tự động nộp bài.</li>
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Bạn có thể chuyển trang và trở lại trong cùng tab. Đồng hồ vẫn chạy. Câu sai sau khi nộp sẽ vào Kho lỗi sai.</p>
      )}
      <button type="button" onClick={onStart} className="mt-6 rounded-xl bg-primary px-6 py-2.5 font-medium text-primary-foreground hover:opacity-90">
        Bắt đầu làm bài
      </button>
    </div>
  )
}
