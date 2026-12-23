/** Bước tự chấm câu tự luận sau khi nộp: so bài làm với đáp án mẫu, bấm Đúng / Chưa đúng. */
import { useState } from 'react'
import { PageTitle, button } from '@/components/paper'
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
      <PageTitle note="So bài mình với đáp án mẫu. Có đủ ý chính thì chấm đúng, thiếu thì chấm chưa đúng.">Tự chấm câu tự luận</PageTitle>
      <ol className="space-y-5">
        {questions.map((q, i) => (
          <li key={q.id} className="border border-border bg-card p-5 shadow-sheet">
            <p className="mb-1 font-bold">Câu tự luận {i + 1}</p>
            <MarkdownView markdown={q.promptMd} />
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="border-t-2 border-edge pt-2">
                <p className="mb-1 text-sm font-semibold">Bài của bạn</p>
                {typeof answers[q.id] === 'string' ? <MarkdownView markdown={answers[q.id] as string} /> : <p className="text-muted-foreground">Bỏ trống</p>}
              </div>
              <div className="border-t-2 border-success pt-2">
                <p className="mb-1 text-sm font-semibold text-success">Đáp án mẫu</p>
                <MarkdownView markdown={q.questionType === 'essay' ? q.correctAnswer : ''} />
              </div>
            </div>
            <div className="mt-4 flex gap-2" role="radiogroup" aria-label={`Tự chấm câu ${i + 1}`}>
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={marks[q.id] === v}
                  disabled={v && typeof answers[q.id] !== 'string'}
                  onClick={() => setMarks((m) => ({ ...m, [q.id]: v }))}
                  className={cn(button.plain, marks[q.id] === v && (v ? 'border-success bg-success text-card hover:bg-success' : 'border-destructive bg-destructive text-card hover:bg-destructive'))}
                >
                  {v ? 'Đúng' : 'Chưa đúng'}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => onDone(marks)} disabled={!done || saving} className={cn(button.main, 'mt-6 min-h-12 w-full text-base')}>
        {saving ? 'Đang lưu bài…' : done ? 'Xem điểm' : 'Chấm hết các câu để xem điểm'}
      </button>
    </div>
  )
}
