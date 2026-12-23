import { useEffect, useState, type FormEvent } from 'react'
import { z } from 'zod'
import { useAuth } from '@/app/session/AuthProvider'
import { useRepository } from '@/app/RepositoryProvider'
import { QuestionTypeSchema, NewExamBankSchema, type ExamBank, type NewExamBank } from '@/types/exam'
import type { Subject } from '@/types/domain'

const draftQuestion = z.object({
  id: z.string(), prompt: z.string(), answer: z.string(), kind: QuestionTypeSchema, options: z.string(),
})
const draftSchema = z.object({ title: z.string(), subjectId: z.string(), minutes: z.string(), questions: z.array(draftQuestion).min(1) })
const newQuestion = (): z.infer<typeof draftQuestion> => ({ id: crypto.randomUUID(), prompt: '', answer: '', kind: 'short_answer', options: '' })
const field = 'mt-1 block w-full rounded-md border border-border bg-background px-3 py-2'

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
  const draftKey = JSON.stringify(['studyos:composer', mode, mode === 'cloud' ? userId : '', bank?.id ?? 'new', initialSubject])
  const [initial] = useState(() => {
    try {
      const saved = draftSchema.safeParse(JSON.parse(localStorage.getItem(draftKey) ?? 'null'))
      if (saved.success) return saved.data
    } catch { /* bản nháp hỏng hoặc storage bị chặn */ }
    return {
      subjectId: bank?.subjectId ?? selected?.id ?? '', title: bank?.title ?? (selected ? `Ôn tập ${selected.name}` : ''),
      minutes: String(bank?.timeLimitMinutes ?? 15),
      questions: bank?.questions.map((q) => ({
        id: q.id, prompt: q.promptMd, kind: q.questionType, options: q.options.join('\n'),
        answer: q.questionType === 'single_choice' ? String(q.correctAnswer + 1) :
          q.questionType === 'multi_choice' ? q.correctAnswer.map((v) => v + 1).join(', ') :
          Array.isArray(q.correctAnswer) ? q.correctAnswer.join('\n') : q.correctAnswer,
      })) ?? [newQuestion()],
    }
  })
  const [subjectId, setSubjectId] = useState(initial.subjectId)
  const [title, setTitle] = useState(initial.title)
  const [minutes, setMinutes] = useState(initial.minutes)
  const [questions, setQuestions] = useState(initial.questions)
  const [stored, setStored] = useState(false)
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify({ title, subjectId, minutes, questions })); setStored(true) }
    catch { setStored(false) }
  }, [title, subjectId, minutes, questions, draftKey])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = (id: string, patch: Partial<ReturnType<typeof newQuestion>>) =>
    setQuestions((rows) => rows.map((row) => row.id === id ? { ...row, ...patch } : row))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const result = NewExamBankSchema.safeParse({
      title: title.trim(), subjectId: subjectId || null, timeLimitMinutes: Number(minutes),
      description: bank?.description ?? null, sourceType: bank?.sourceType ?? 'manual',
      questions: questions.map((q) => {
        const original = bank?.questions.find((v) => v.id === q.id)
        const choice = q.kind === 'single_choice' || q.kind === 'multi_choice'
        const lines = q.answer.split('\n').map((s) => s.trim()).filter(Boolean)
        const indexes = q.answer.split(',').map((s) => Number(s.trim()) - 1)
        return {
          id: crypto.randomUUID(), chapterTag: original?.chapterTag ?? 'Ôn tập', difficulty: original?.difficulty ?? 3,
          questionType: q.kind, options: choice ? q.options.split('\n').map((s) => s.trim()) : [],
          explanationMd: original?.explanationMd ?? null, promptMd: q.prompt.trim(),
          correctAnswer: q.kind === 'short_answer' ? lines : q.kind === 'essay' ? q.answer.trim() :
            q.kind === 'single_choice' ? Number(q.answer.trim()) - 1 : [...new Set(indexes)],
        }
      }),
    })
    if (!result.success) {
      setError('Kiểm tra tên đề, thời gian, nội dung câu hỏi và đáp án.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onCreate(result.data)
      try { localStorage.removeItem(draftKey) } catch { /* storage unavailable */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lưu đề thất bại. Hãy thử lại.')
      setBusy(false)
    }
  }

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
        {questions.map((q, i) => <fieldset key={q.id} className="space-y-2 border-t border-border pt-2">
          <legend className="font-medium">Câu {i + 1}</legend>
          <label className="block">Cách chấm<select aria-label="Cách chấm" className={field} value={q.kind} onChange={(e) => update(q.id, { kind: QuestionTypeSchema.parse(e.target.value) })}>
            <option value="short_answer">Đáp án ngắn, chấm tự động</option><option value="essay">Tự luận, tự đối chiếu đáp án mẫu</option>
            <option value="single_choice">Trắc nghiệm một đáp án</option><option value="multi_choice">Trắc nghiệm nhiều đáp án</option>
          </select></label>
          <label className="block">Câu hỏi<textarea required className={field} value={q.prompt} onChange={(e) => update(q.id, { prompt: e.target.value })} /></label>
          {(q.kind === 'single_choice' || q.kind === 'multi_choice') && <label className="block">Các lựa chọn (mỗi dòng một lựa chọn)<textarea required className={field} value={q.options} onChange={(e) => update(q.id, { options: e.target.value })} /></label>}
          <p className="text-xs text-muted-foreground">{q.kind === 'short_answer' ? 'Mỗi dòng là một đáp án được chấp nhận.' : q.kind.includes('choice') ? 'Nhập số thứ tự đáp án đúng từ 1. Phân cách nhiều số bằng dấu phẩy.' : 'Dùng đáp án mẫu để tự đối chiếu sau khi nộp.'}</p>
          <label className="block">Đáp án mẫu<textarea required className={field} value={q.answer} onChange={(e) => update(q.id, { answer: e.target.value })} /></label>
          {questions.length > 1 && <button type="button" onClick={() => setQuestions((rows) => rows.filter((row) => row.id !== q.id))}>Bỏ câu {i + 1}</button>}
        </fieldset>)}
        <button type="button" className="rounded-md border border-border px-3 py-2" onClick={() => setQuestions((rows) => [...rows, newQuestion()])}>Thêm câu hỏi</button>
      </fieldset>
      <p className="text-xs text-muted-foreground">{stored ? 'Đã lưu nháp trên máy. Mở lại trình soạn này để tiếp tục.' : 'Chưa lưu được bản nháp trên máy.'}</p>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" disabled={busy} onClick={onClose}>Đóng</button>
        <button type="submit" disabled={busy} className="rounded-md bg-primary px-3 py-2 text-primary-foreground">{busy ? 'Đang lưu…' : 'Lưu đề và luyện tập'}</button>
      </div>
    </form>
  )
}
