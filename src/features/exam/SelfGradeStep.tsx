/** Bước tự chấm câu tự luận sau khi nộp: so bài làm với đáp án mẫu, bấm Đúng / Chưa đúng. */
import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { cn } from '@/lib/cn'
import type { AnswerValue, ExamQuestion } from '@/types/exam'

interface Props {
  questions: ExamQuestion[]
  answers: Record<string, AnswerValue>
  saving: boolean
  onDone: (marks: Record<string, boolean>) => void
}

export function SelfGradeStep({ questions, answers, saving, onDone }: Props) {
  // Câu bỏ trống chỉ có thể "Chưa đúng" (nút Đúng bị khóa) -> chấm sẵn, khỏi bắt người dùng bấm thừa
  const [marks, setMarks] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(questions.filter((q) => typeof answers[q.id] !== 'string').map((q) => [q.id, false])),
  )
  const done = questions.every((q) => marks[q.id] !== undefined)

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-xl font-semibold">Tự chấm câu tự luận</h1>
      <p className="mt-1 text-sm text-muted-foreground">Trung thực với chính mình: chỉ chọn "Đúng" khi bài làm có đủ ý chính của đáp án mẫu.</p>
      <ol className="mt-4 space-y-4">
        {questions.map((q, i) => (
          <li key={q.id} className="rounded-xl border border-border bg-card p-4 text-sm">
            <p className="mb-2 text-xs text-muted-foreground">Câu tự luận {i + 1}</p>
            <MarkdownView markdown={q.promptMd} />
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-secondary/50 p-3">
                <p className="mb-1 text-xs font-semibold text-muted-foreground">BÀI LÀM CỦA BẠN</p>
                {typeof answers[q.id] === 'string' ? <MarkdownView markdown={answers[q.id] as string} /> : <p className="italic text-muted-foreground">(bỏ trống)</p>}
              </div>
              <div className="rounded-lg border border-success/40 p-3">
                <p className="mb-1 text-xs font-semibold text-success">ĐÁP ÁN MẪU</p>
                <MarkdownView markdown={q.questionType === 'essay' ? q.correctAnswer : ''} />
              </div>
            </div>
            <div className="mt-3 flex gap-2" role="radiogroup" aria-label={`Tự chấm câu ${i + 1}`}>
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={marks[q.id] === v}
                  disabled={v && typeof answers[q.id] !== 'string'}
                  onClick={() => setMarks((m) => ({ ...m, [q.id]: v }))}
                  className={cn('flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm disabled:opacity-40', marks[q.id] === v ? (v ? 'border-success bg-success/15' : 'border-destructive bg-destructive/15') : 'border-border')}
                >
                  {v ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
                  {v ? 'Đúng' : 'Chưa đúng'}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => onDone(marks)} disabled={!done || saving} className="mt-5 w-full rounded-xl bg-primary py-3 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
        {saving ? 'Đang lưu kết quả…' : done ? 'Xem kết quả' : 'Chấm hết các câu để xem kết quả'}
      </button>
    </div>
  )
}
