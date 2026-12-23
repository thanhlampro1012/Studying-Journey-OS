/**
 * Trang Thi thử: danh sách đề, nhập và xuất tệp đề, đề ngắn từ sổ lỗi sai, các bài đã làm.
 */
import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { BlankPage, PageTitle, button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { AiExamDialog } from './AiExamDialog'
import { ExamComposer } from './ExamComposer'
import { Score } from './ExamPaper'
import { useMistakes } from '@/features/mistakes/useMistakes'
import { useSubjects } from '@/features/subjects/useSubjects'
import type { ExamBank } from '@/types/exam'
import { parseDeckInWorker } from './lib/deckWorkerClient'
import { mistakesToMiniExam } from './lib/examLinks'
import { bankToDeck, deckFileName } from './lib/portableDeck'
import { scoreOutOfTen } from './lib/teacherNote'
import { useAttempts, useBanks, useExamActions } from './useExams'

const menuItem = 'px-3 py-2 text-left text-sm hover:bg-secondary'

export default function ExamListPage() {
  const [params, setParams] = useSearchParams()
  const banks = useBanks()
  const attempts = useAttempts({ limit: 60 })
  const subjects = useSubjects()
  const mistakes = useMistakes()
  const actions = useExamActions()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; lines: string[] } | null>(null)
  const [aiOpen, setAiOpen] = useState(false)

  const editing = banks.data?.find((b) => b.id === params.get('edit'))
  const subjectName = (id: string | null) => subjects.data?.find((s) => s.id === id)?.name ?? null
  const openMistakes = mistakes.data?.filter((m) => !m.mastered).length ?? 0

  const importDeck = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = ''
    if (!file) return
    setMessage(null)
    const result = await parseDeckInWorker(await file.text(), subjects.data ?? [])
    if (!result.ok) return setMessage({ tone: 'error', lines: [`Không nhập được "${file.name}":`, ...result.errors] })
    try {
      const bank = await actions.createBank.mutateAsync(result.bank)
      setMessage({ tone: 'ok', lines: [`Đã nhập “${bank.title}”, ${bank.questions.length} câu.`, ...result.warnings] })
    } catch (e) {
      setMessage({ tone: 'error', lines: [e instanceof Error ? e.message : 'Lưu đề thất bại'] })
    }
  }

  const exportDeck = (bank: ExamBank) => {
    const code = subjects.data?.find((s) => s.id === bank.subjectId)?.code ?? null
    const blob = new Blob([JSON.stringify(bankToDeck(bank, code), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: deckFileName(bank.title) })
    a.click()
    URL.revokeObjectURL(url)
  }

  const startMiniExam = async () => {
    const bank = mistakesToMiniExam(mistakes.data ?? [], null)
    if (!bank) return
    try {
      const created = await actions.createBank.mutateAsync(bank)
      void navigate(`/exam/${created.id}`)
    } catch (e) {
      setMessage({ tone: 'error', lines: [e instanceof Error ? e.message : 'Chưa tạo được đề. Hãy thử lại.'] })
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle
        note="Làm đề có bấm giờ, chấm điểm ngay. Câu nào sai tự vào sổ lỗi sai."
        actions={<button type="button" onClick={() => setParams({ compose: '' })} className={button.main}>Soạn đề ôn tập</button>}
      >
        Thi thử
      </PageTitle>
      <div className="mb-6 flex flex-wrap gap-2">
        <button type="button" onClick={() => void startMiniExam()} disabled={openMistakes === 0 || actions.createBank.isPending} className={button.plain}>
          {openMistakes ? `Ra đề từ ${openMistakes} lỗi sai` : 'Ra đề từ lỗi sai'}
        </button>
        <button type="button" onClick={() => setAiOpen(true)} className={button.plain}>Nhờ Claude ra đề</button>
        <button type="button" onClick={() => fileInput.current?.click()} className={button.plain}>Nhập đề từ tệp</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => void importDeck(e.target.files?.[0])} />
      </div>

      {(params.has('compose') || editing) && subjects.data && <ExamComposer
        key={editing?.id ?? params.get('compose')} bank={editing}
        subjects={subjects.data}
        initialSubject={params.get('compose') ?? ''}
        onClose={() => setParams({})}
        onCreate={async (input) => {
          const bank = editing ? await actions.updateBank.mutateAsync({ id: editing.id, input }) : await actions.createBank.mutateAsync(input)
          void navigate(`/exam/${bank.id}`, { replace: true })
        }}
      />}
      {aiOpen && subjects.data && (
        <AiExamDialog
          subjects={subjects.data}
          onClose={() => setAiOpen(false)}
          onSaved={(id, warnings) => {
            setAiOpen(false)
            setMessage({ tone: 'ok', lines: ['Đã có đề. Đọc lại câu hỏi bên dưới rồi bấm lưu để vào thi.', ...warnings] })
            setParams({ edit: id })
          }}
        />
      )}
      {message && (
        <div role={message.tone === 'error' ? 'alert' : 'status'} className={cn('mb-5 border-l-4 pl-4 text-sm', message.tone === 'error' ? 'border-destructive text-destructive' : 'border-success')}>
          {message.lines.map((l) => <p key={l}>{l}</p>)}
        </div>
      )}

      {banks.isPending && <p className="text-sm text-muted-foreground">Đang lấy đề…</p>}
      <ul className="stagger space-y-3">
        {banks.data?.map((b) => {
          const best = Math.max(-1, ...(attempts.data ?? []).filter((a) => a.bankId === b.id).map((a) => a.scorePct))
          const from = [`${b.questions.length} câu`, `${b.timeLimitMinutes} phút`, subjectName(b.subjectId), b.sourceType === 'mistake_generated' ? 'từ sổ lỗi sai' : null].filter(Boolean).join(', ')
          return (
            <li key={b.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border border-border bg-card px-5 py-4 shadow-sheet">
              <div className="min-w-[min(12rem,100%)] flex-1">
                <p className="font-bold [overflow-wrap:anywhere]">{b.title}</p>
                <p className="text-sm text-muted-foreground">{from}</p>
              </div>
              {best >= 0 && <span className="flex items-center gap-1 text-sm text-muted-foreground">cao nhất <Score value={scoreOutOfTen(best)} small /></span>}
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/exam/${b.id}`} className={button.main}>Làm bài</Link>
                <Link to={`/exam/${b.id}?mode=boss`} className={button.plain}>Thi như thật</Link>
                <details className="relative">
                  <summary className={cn(button.quiet, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')} aria-label={`Việc khác với đề ${b.title}`}>Khác</summary>
                  <div className="absolute right-0 top-full z-20 grid w-40 rounded-md border border-border bg-card py-1 shadow-soft">
                    <button type="button" className={menuItem} onClick={() => setParams({ edit: b.id })}>Sửa đề</button>
                    <button type="button" className={menuItem} onClick={() => exportDeck(b)}>Tải tệp đề</button>
                    <button type="button" className={cn(menuItem, 'text-destructive')} onClick={() => window.confirm(`Xóa đề "${b.title}"? Các bài đã thi vẫn còn.`) && actions.removeBank.mutate(b.id)}>Xóa đề</button>
                  </div>
                </details>
              </div>
            </li>
          )
        })}
      </ul>
      {banks.data?.length === 0 && !params.has('compose') && (
        <BlankPage title="Chưa có đề nào">
          <p>Soạn vài câu từ bài vừa học, hoặc nhập một tệp đề bạn bè gửi.</p>
        </BlankPage>
      )}

      {!!attempts.data?.length && (
        <section className="mt-9">
          <h2 className="text-lg font-bold">Bài đã làm</h2>
          <ul className="mt-2 border-t border-foreground/50">
            {attempts.data.slice(0, 8).map((a) => (
              <li key={a.id}>
                <Link to={`/exam/attempts/${a.id}`} className="flex items-center gap-4 border-b border-border bg-card px-3 py-1.5 hover:bg-secondary">
                  <Score value={scoreOutOfTen(a.scorePct)} small />
                  <span className="min-w-0 flex-1 truncate">{a.snapshot.bankTitle}{a.mode === 'boss_fight' && <span className="text-sm text-muted-foreground">, thi như thật</span>}</span>
                  <time dateTime={a.completedAt} className="shrink-0 text-sm text-muted-foreground tabular-nums">{new Date(a.completedAt).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}</time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
