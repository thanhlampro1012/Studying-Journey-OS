/**
 * Phòng thi: màn hình giới thiệu -> làm bài -> (tự chấm tự luận) -> lưu lượt thi -> trang kết quả.
 * "Thi như thật" (mode boss_fight): toàn màn hình + cảnh báo mỗi lần rời tab.
 * Phím tắt: ← → chuyển câu, F gắn cờ, A–D chọn phương án.
 */
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { button } from '@/components/paper'
import { useAuth } from '@/app/session/AuthProvider'
import { useRepository } from '@/app/RepositoryProvider'
import { restoreExamDraft } from './lib/examDraft'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { formatClock } from '@/features/focus-studio/lib/timer'
import { cn } from '@/lib/cn'
import type { ExamBank } from '@/types/exam'
import { ExamPaper } from './ExamPaper'
import { Bubble, QuestionView } from './QuestionView'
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

  // Thi như thật: ẩn mục lục trong lúc làm bài, xong thì trả lại như cũ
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

  // Rời tab = vi phạm (đếm ở mọi chế độ, chỉ thi như thật mới cảnh báo to)
  useEffect(() => {
    if (!running) return
    const onVisibility = () => {
      if (document.visibilityState !== 'hidden') return
      setSession((s) => {
        const next = s && recordTabSwitch(s)
        if (next && boss) setWarning(`Bạn vừa rời phòng thi, lần thứ ${next.tabSwitches}. Đi thi thật là bị lập biên bản đấy.`)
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

  const save = async (selfMarks: Record<string, boolean>) => {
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
  }

  // Nộp xong: câu tự luận cần tự chấm, không có thì lưu ngay
  const essays = bank.questions.filter((q) => q.questionType === 'essay')
  useEffect(() => {
    if (finished && !submitAttempt.isError && essays.length === 0) void save({})
  })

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
  const blank = unansweredCount(session)
  const last = currentId(session) === bank.questions.at(-1)?.id
  return (
    <div className="mx-auto max-w-5xl">
      <div className="sticky -top-4 z-10 -mx-4 mb-5 flex items-center gap-4 border-b border-foreground/60 bg-card px-4 py-2 sm:-top-6 sm:mx-0 sm:border">
        <h1 className="min-w-0 flex-1 truncate font-bold">{bank.title}</h1>
        {session.tabSwitches > 0 && <span className="text-sm text-destructive">Rời phòng {session.tabSwitches} lần</span>}
        <span className={cn('text-2xl font-bold tabular-nums', left < 60_000 ? 'text-destructive' : left < 5 * 60_000 && 'text-warning')} aria-label="Thời gian còn lại" role="timer">{formatClock(left)}</span>
        <button type="button" onClick={submitNow} className={button.main}>Nộp bài</button>
      </div>

      {draftError && <p role="alert" className="mb-4 text-destructive">Trình duyệt chưa lưu được bài nháp. Giữ trang này mở đến khi nộp nhé.</p>}
      {warning && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-4 border-l-4 border-destructive bg-card px-4 py-2 text-destructive">
          <p>{warning}</p>
          <button type="button" onClick={() => setWarning(null)} className={button.quiet}>Đã hiểu</button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="border border-border bg-card p-5 shadow-sheet sm:p-7">
          {q && (
            <QuestionView
              key={q.id}
              question={q}
              index={session.index}
              answer={session.answers[q.id]}
              onAnswer={(v) => setSession((s) => s && setAnswer(s, q.id, v))}
              onToggleOption={(o) => setSession((s) => s && toggleOption(s, q.id, o))}
            />
          )}
          <div className="mt-7 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setSession((s) => s && goTo(s, s.index - 1, Date.now()))} disabled={session.index === 0} className={button.plain}>Câu trước</button>
            <button type="button" onClick={() => setSession((s) => s && goTo(s, s.index + 1, Date.now()))} disabled={last} className={button.plain}>Câu sau</button>
            <button type="button" onClick={() => q && setSession((s) => s && toggleFlag(s, q.id))} aria-pressed={!!(q && session.flags[q.id])} title="Phím F" className={cn(button.quiet, 'ml-auto', q && session.flags[q.id] && 'text-destructive')}>
              {q && session.flags[q.id] ? 'Bỏ đánh dấu' : 'Phân vân, xem lại sau'}
            </button>
          </div>
        </div>
        <AnswerSheet bank={bank} session={session} blank={blank} onGo={(i) => setSession((s) => s && goTo(s, i, Date.now()))} />
      </div>
    </div>
  )
}

/** Phiếu trả lời trắc nghiệm: mỗi câu một dòng ô tròn, bấm để nhảy tới câu đó. Điện thoại chỉ hiện số câu. */
function AnswerSheet({ bank, session, blank, onGo }: { bank: ExamBank; session: ExamSession; blank: number; onGo: (index: number) => void }) {
  return (
    <nav aria-label="Phiếu trả lời" className="border-2 border-primary/50 bg-card p-3 md:max-h-[calc(100dvh-14rem)] md:overflow-y-auto">
      <p className="mb-2 text-sm font-semibold text-primary">{blank ? `Còn ${blank} câu chưa làm` : 'Đã làm hết'}</p>
      <ol className="flex flex-wrap gap-1.5 md:block">
        {bank.questions.map((x, i) => {
          const answer = session.answers[x.id]
          const done = isAnswered(answer)
          const picked = (o: number) => answer === o || (Array.isArray(answer) && answer.includes(o))
          return (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => onGo(i)}
                aria-current={i === session.index}
                aria-label={`Câu ${i + 1}${done ? ', đã làm' : ''}${session.flags[x.id] ? ', phân vân' : ''}`}
                className={cn('flex min-h-9 w-full min-w-9 items-center justify-center gap-1.5 rounded-sm px-1.5 md:justify-start', i === session.index ? 'bg-marker/50' : 'hover:bg-secondary', done && 'max-md:bg-foreground max-md:text-card', i === session.index && 'max-md:outline-2 max-md:outline-primary')}
              >
                <span className={cn('w-6 text-sm font-bold tabular-nums md:text-right', session.flags[x.id] && 'text-destructive underline decoration-2 underline-offset-4')}>{i + 1}</span>
                <span className="hidden gap-1 md:flex" aria-hidden>
                  {x.options.length ? x.options.slice(0, 6).map((_, o) => <Bubble key={o} small letter={String.fromCharCode(65 + o)} filled={picked(o)} square={x.questionType === 'multi_choice'} />) : <span className={cn('w-20 border-b-2', done ? 'border-foreground' : 'border-dotted border-edge')} />}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Intro({ bank, boss, onStart }: { bank: ExamBank; boss: boolean; onStart: () => void }) {
  return (
    <div className="mx-auto max-w-3xl">
      <ExamPaper title={bank.title} subjectId={bank.subjectId} minutes={bank.timeLimitMinutes}>
        <div className="mt-6 space-y-1">
          <p>Đề có {bank.questions.length} câu. Hết giờ bài tự nộp.</p>
          <p className="text-muted-foreground">
            {boss
              ? 'Thi như thật: màn hình phóng to, mục lục ẩn đi, rời sang tab khác lần nào là ghi lại lần đó.'
              : 'Bài làm được giữ lại nếu bạn mở trang khác trong tab này, nhưng đồng hồ vẫn chạy.'}
          </p>
        </div>
        <button type="button" onClick={onStart} className={cn(button.main, 'mt-6 min-h-12 px-6 text-base')}>Bắt đầu làm bài</button>
      </ExamPaper>
    </div>
  )
}
