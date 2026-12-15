/**
 * Trang Thi thử: danh sách đề, nhập / xuất Portable Deck, đề mini từ Kho lỗi sai, lịch sử thi.
 */
import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Download, FileUp, Flame, Play, Sparkles, Swords, Trash2, Wand2 } from 'lucide-react'
import { AiExamDialog } from './AiExamDialog'
import { ExamComposer } from './ExamComposer'
import { useMistakes } from '@/features/mistakes/useMistakes'
import { useSubjects } from '@/features/subjects/useSubjects'
import type { ExamBank } from '@/types/exam'
import { parseDeckInWorker } from './lib/deckWorkerClient'
import { mistakesToMiniExam } from './lib/examLinks'
import { bankToDeck, deckFileName } from './lib/portableDeck'
import { useAttempts, useBanks, useExamActions } from './useExams'

const btn = 'flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50'

export default function ExamListPage() {
  const [params, setParams] = useSearchParams()
  const banks = useBanks()
  const attempts = useAttempts({ limit: 8 })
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
      setMessage({ tone: 'ok', lines: [`Đã nhập "${bank.title}" — ${bank.questions.length} câu.`, ...result.warnings] })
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
    <div className="mx-auto max-w-3xl">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto flex items-center gap-2 text-xl font-semibold">
          <Swords className="size-5 text-primary" aria-hidden /> Thi thử
        </h1>
        <button type="button" onClick={() => setParams({ compose: '' })} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">Soạn đề ôn tập</button>
        <button type="button" onClick={() => setAiOpen(true)} className={btn} title="Claude ra đề theo form đề và tài liệu bạn chọn">
          <Sparkles className="size-4 text-primary" aria-hidden /> Tạo đề bằng AI
        </button>
        <button type="button" onClick={() => void startMiniExam()} disabled={openMistakes === 0 || actions.createBank.isPending} className={btn} title="Gom lỗi chưa khắc phục thành đề 15 phút">
          <Wand2 className="size-4" aria-hidden /> Đề diệt lỗi sai ({openMistakes})
        </button>
        <button type="button" onClick={() => fileInput.current?.click()} className={btn}>
          <FileUp className="size-4" aria-hidden /> Nhập đề (.json)
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => void importDeck(e.target.files?.[0])} />
      </header>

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
            setMessage({ tone: 'ok', lines: ['Đã tạo đề bằng AI. Xem lại câu hỏi bên dưới rồi bấm lưu để vào thi.', ...warnings] })
            setParams({ edit: id })
          }}
        />
      )}
      {message && (
        <div role={message.tone === 'error' ? 'alert' : 'status'} className={`mt-3 rounded-lg border px-3 py-2 text-sm ${message.tone === 'error' ? 'border-destructive/40 text-destructive' : 'border-primary/40'}`}>
          {message.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}

      {banks.isPending && <p className="mt-6 text-sm text-muted-foreground">Đang tải đề…</p>}
      <ul className="stagger mt-4 space-y-2">
        {banks.data?.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{b.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {b.questions.length} câu · {b.timeLimitMinutes} phút{subjectName(b.subjectId) ? ` · ${subjectName(b.subjectId)}` : ''}
                {b.sourceType === 'mistake_generated' && ' · từ Kho lỗi sai'}
              </p>
            </div>
            <Link to={`/exam/${b.id}`} className="flex items-center gap-1 rounded-md bg-secondary px-3 py-1.5 text-sm hover:opacity-90">
              <Play className="size-4" aria-hidden /> Thi thường
            </Link>
            <Link to={`/exam/${b.id}?mode=boss`} className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90" title="Toàn màn hình, cảnh báo chuyển tab">
              <Flame className="size-4" aria-hidden /> Boss Fight
            </Link>
            <button type="button" className={btn} onClick={() => setParams({ edit: b.id })}>Sửa đề</button>
            <button type="button" onClick={() => exportDeck(b)} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={`Xuất đề ${b.title}`}>
              <Download className="size-4" />
            </button>
            <button type="button" onClick={() => window.confirm(`Xóa đề "${b.title}"? Lịch sử điểm vẫn được giữ.`) && actions.removeBank.mutate(b.id)} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive" aria-label={`Xóa đề ${b.title}`}>
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {banks.data?.length === 0 && <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Soạn câu hỏi đầu tiên từ bài giảng hoặc nhập một bộ đề có sẵn.</p>}

      {!!attempts.data?.length && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Lần thi gần đây</h2>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {attempts.data.map((a) => (
              <li key={a.id}>
                <Link to={`/exam/attempts/${a.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-card">
                  <span className={`w-14 font-semibold tabular-nums ${a.scorePct >= 80 ? 'text-success' : a.scorePct >= 50 ? 'text-primary' : 'text-destructive'}`}>{Math.round(a.scorePct)}%</span>
                  <span className="min-w-0 flex-1 truncate">{a.snapshot.bankTitle}</span>
                  {a.mode === 'boss_fight' && <Flame className="size-3.5 text-primary" aria-label="Boss Fight" />}
                  <span className="text-xs text-muted-foreground">{new Date(a.completedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
