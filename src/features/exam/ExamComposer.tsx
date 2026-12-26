import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/app/session/AuthProvider'
import { useRepository } from '@/app/RepositoryProvider'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { QuestionTypeSchema, type ExamBank, type NewExamBank } from '@/types/exam'
import type { Subject } from '@/types/domain'
import {
  DraftComposerSchema,
  bankToComposerDraft,
  buildExamBankFromDraft,
  createEmptyDraftQuestion,
  type DraftQuestion,
} from './lib/examComposer'

const field = 'mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

const DIFFICULTY_OPTIONS = [
  { value: 1, label: '1 · Rất dễ' },
  { value: 2, label: '2 · Dễ' },
  { value: 3, label: '3 · Trung bình' },
  { value: 4, label: '4 · Khó' },
  { value: 5, label: '5 · Rất khó' },
] as const

interface Props {
  subjects: Subject[]
  bank?: ExamBank
  initialSubject: string
  onClose: () => void
  onCreate: (bank: NewExamBank) => Promise<void>
}

export function ExamComposer({ subjects, initialSubject, bank, onClose, onCreate }: Props) {
  const selected = subjects.find((subject) => subject.id === initialSubject)
  const { mode } = useRepository()
  const { userId } = useAuth()
  const docs = useLocalDocuments()
  const draftKey = JSON.stringify(['studyos:composer', mode, mode === 'cloud' ? userId : '', bank?.id ?? 'new', initialSubject])
  const [initial] = useState(() => {
    try {
      const saved = DraftComposerSchema.safeParse(JSON.parse(localStorage.getItem(draftKey) ?? 'null'))
      if (saved.success) return saved.data
    } catch { /* bản nháp hỏng hoặc storage bị chặn */ }
    return bankToComposerDraft(bank, selected)
  })
  const [subjectId, setSubjectId] = useState(initial.subjectId)
  const [title, setTitle] = useState(initial.title)
  const [minutes, setMinutes] = useState(initial.minutes)
  const [questions, setQuestions] = useState<DraftQuestion[]>(initial.questions)
  const [stored, setStored] = useState(false)
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify({ title, subjectId, minutes, questions })); setStored(true) }
    catch { setStored(false) }
  }, [title, subjectId, minutes, questions, draftKey])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = (id: string, patch: Partial<DraftQuestion>) =>
    setQuestions((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const built = buildExamBankFromDraft({ title, subjectId, minutes, questions }, bank)
    if (!built.ok) {
      setError(built.error)
      return
    }
    setBusy(true)
    setError('')
    try {
      await onCreate(built.data)
      try { localStorage.removeItem(draftKey) } catch { /* storage unavailable */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lưu đề thất bại. Hãy thử lại.')
      setBusy(false)
    }
  }

  const scopedDocs = (docs.data ?? []).filter((d) => !subjectId || !d.subjectId || d.subjectId === subjectId)

  return (
    <form onSubmit={(event) => void submit(event)} className="my-4 space-y-4 rounded-xl border border-border bg-card p-4 text-sm" aria-label="Soạn đề ôn tập">
      <fieldset disabled={busy} className="space-y-3">
        <label className="block">Tên đề<input required maxLength={140} className={field} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Môn học<select aria-label="Môn học" className={field} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Ôn tập chung</option>
            {subjects.map((s) => <option value={s.id} key={s.id}>{s.name}</option>)}
          </select></label>
          <label>Thời gian (phút)<input type="number" required min={1} max={240} className={field} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
        </div>

        {questions.map((q, i) => (
          <fieldset key={q.id} className="space-y-2.5 border-t border-border pt-3">
            <legend className="font-medium">Câu {i + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                Cách chấm
                <select aria-label="Cách chấm" className={field} value={q.kind} onChange={(e) => update(q.id, { kind: QuestionTypeSchema.parse(e.target.value) })}>
                  <option value="short_answer">Đáp án ngắn, chấm tự động</option>
                  <option value="essay">Tự luận, tự đối chiếu đáp án mẫu</option>
                  <option value="single_choice">Trắc nghiệm một đáp án</option>
                  <option value="multi_choice">Trắc nghiệm nhiều đáp án</option>
                </select>
              </label>
              <label className="block">
                Chương / chủ đề
                <input
                  maxLength={80}
                  className={field}
                  value={q.chapterTag}
                  placeholder="VD: Chương 3 · Đồ thị"
                  onChange={(e) => update(q.id, { chapterTag: e.target.value })}
                />
              </label>
              <label className="block">
                Độ khó
                <select
                  aria-label="Độ khó"
                  className={field}
                  value={q.difficulty}
                  onChange={(e) => update(q.id, { difficulty: Number(e.target.value) })}
                >
                  {DIFFICULTY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">Câu hỏi<textarea required className={field} value={q.prompt} onChange={(e) => update(q.id, { prompt: e.target.value })} /></label>
            {(q.kind === 'single_choice' || q.kind === 'multi_choice') && (
              <label className="block">Các lựa chọn (mỗi dòng một lựa chọn)<textarea required className={field} value={q.options} onChange={(e) => update(q.id, { options: e.target.value })} /></label>
            )}
            <p className="text-xs text-muted-foreground">
              {q.kind === 'short_answer'
                ? 'Mỗi dòng là một đáp án được chấp nhận.'
                : q.kind.includes('choice')
                  ? 'Nhập số thứ tự đáp án đúng từ 1. Phân cách nhiều số bằng dấu phẩy.'
                  : 'Dùng đáp án mẫu để tự đối chiếu sau khi nộp.'}
            </p>
            <label className="block">Đáp án mẫu<textarea required className={field} value={q.answer} onChange={(e) => update(q.id, { answer: e.target.value })} /></label>
            <label className="block">
              Giải thích đáp án <span className="font-normal text-muted-foreground">(tùy chọn, hỗ trợ Markdown & $LaTeX$)</span>
              <textarea
                rows={2}
                className={field}
                value={q.explanationMd}
                placeholder="Ghi ngắn gọn lý do đúng / mẹo nhớ nhanh…"
                onChange={(e) => update(q.id, { explanationMd: e.target.value })}
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
              <label className="block text-xs text-muted-foreground">
                Tài liệu bài giảng <span className="font-normal">(tùy chọn)</span>
                <select className={field} value={q.sourceDocId} onChange={(e) => update(q.id, { sourceDocId: e.target.value })}>
                  <option value="">Không gắn tài liệu</option>
                  {scopedDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-muted-foreground">
                Trang bài giảng
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  className={field}
                  placeholder="VD: 14"
                  value={q.sourcePage}
                  onChange={(e) => update(q.id, { sourcePage: e.target.value })}
                />
              </label>
            </div>

            {questions.length > 1 && (
              <button
                type="button"
                className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-destructive"
                onClick={() => setQuestions((rows) => rows.filter((row) => row.id !== q.id))}
              >
                Bỏ câu {i + 1}
              </button>
            )}
          </fieldset>
        ))}

        <button type="button" className="rounded-md border border-border px-3 py-2 hover:bg-secondary" onClick={() => setQuestions((rows) => [...rows, createEmptyDraftQuestion()])}>
          Thêm câu hỏi
        </button>
      </fieldset>
      <p className="text-xs text-muted-foreground">{stored ? 'Đã lưu nháp trên máy. Mở lại trình soạn này để tiếp tục.' : 'Chưa lưu được bản nháp trên máy.'}</p>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" disabled={busy} onClick={onClose} className="rounded-md px-3 py-2 text-muted-foreground hover:bg-secondary hover:text-foreground">Đóng</button>
        <button type="submit" disabled={busy} className="rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
          {busy ? 'Đang lưu…' : 'Lưu đề và luyện tập'}
        </button>
      </div>
    </form>
  )
}
