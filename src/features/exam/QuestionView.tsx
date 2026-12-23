/** Hiển thị một câu hỏi + ô trả lời theo loại câu. */
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { cn } from '@/lib/cn'
import type { AnswerValue, ExamQuestion } from '@/types/exam'

interface Props {
  question: ExamQuestion
  index: number
  answer: AnswerValue | undefined
  onAnswer: (value: AnswerValue) => void
  onToggleOption: (option: number) => void
}

const TYPE_LABEL = { single_choice: 'Chọn 1 đáp án', multi_choice: 'Chọn tất cả đáp án đúng', short_answer: 'Điền đáp án ngắn', essay: 'Tự luận — tự chấm sau khi nộp' }

export function QuestionView({ question: q, index, answer, onAnswer, onToggleOption }: Props) {
  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">
        Câu {index + 1} · {q.chapterTag} · <span className="text-primary">{TYPE_LABEL[q.questionType]}</span>
      </p>
      <div className="text-[15px]">
        <MarkdownView markdown={q.promptMd} />
      </div>

      {(q.questionType === 'single_choice' || q.questionType === 'multi_choice') && (
        <ul className="stagger mt-4 space-y-2" role={q.questionType === 'single_choice' ? 'radiogroup' : 'group'} aria-label="Các phương án">
          {q.options.map((opt, i) => {
            const selected = q.questionType === 'single_choice' ? answer === i : Array.isArray(answer) && answer.includes(i)
            return (
              <li key={i}>
                <button
                  type="button"
                  role={q.questionType === 'single_choice' ? 'radio' : 'checkbox'}
                  aria-checked={selected}
                  onClick={() => (q.questionType === 'single_choice' ? onAnswer(i) : onToggleOption(i))}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors',
                    selected ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-primary/40',
                  )}
                >
                  <span className={cn('grid size-6 shrink-0 place-items-center border text-xs font-semibold', q.questionType === 'single_choice' ? 'rounded-full' : 'rounded-md', selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="min-w-0 pt-0.5">
                    <MarkdownView markdown={opt} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {q.questionType === 'short_answer' && (
        <input
          value={typeof answer === 'string' ? answer : ''}
          onChange={(e) => onAnswer(e.target.value || null)}
          placeholder="Nhập đáp án…"
          aria-label="Đáp án"
          className="mt-4 w-full rounded-xl border border-border bg-background px-4 py-3 font-mono text-sm outline-none focus:border-primary"
        />
      )}

      {q.questionType === 'essay' && (
        <textarea
          value={typeof answer === 'string' ? answer : ''}
          onChange={(e) => onAnswer(e.target.value || null)}
          rows={7}
          placeholder="Viết lời giải của bạn (Markdown, $LaTeX$)…"
          aria-label="Bài làm tự luận"
          className="mt-4 w-full resize-y rounded-xl border border-border bg-background px-4 py-3 font-mono text-[13px] outline-none focus:border-primary"
        />
      )}
    </div>
  )
}
