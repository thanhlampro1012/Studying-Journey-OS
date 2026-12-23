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

const TYPE_LABEL = { single_choice: 'chọn một đáp án', multi_choice: 'chọn mọi đáp án đúng', short_answer: 'điền đáp án', essay: 'tự luận, nộp bài rồi tự chấm' }

export function QuestionView({ question: q, index, answer, onAnswer, onToggleOption }: Props) {
  const single = q.questionType === 'single_choice'
  return (
    <div>
      <p className="text-sm">
        <strong>Câu {index + 1}</strong> <span className="text-muted-foreground">({TYPE_LABEL[q.questionType]})</span>
      </p>
      <div className="mt-2 text-lg"><MarkdownView markdown={q.promptMd} /></div>

      {(single || q.questionType === 'multi_choice') && (
        <ul className="mt-4" role={single ? 'radiogroup' : 'group'} aria-label="Các phương án">
          {q.options.map((opt, i) => {
            const selected = single ? answer === i : Array.isArray(answer) && answer.includes(i)
            return (
              <li key={i} className="border-t border-border last:border-b">
                <button
                  type="button"
                  role={single ? 'radio' : 'checkbox'}
                  aria-checked={selected}
                  onClick={() => (single ? onAnswer(i) : onToggleOption(i))}
                  className={cn('flex min-h-12 w-full items-start gap-3 px-2 py-2.5 text-left hover:bg-secondary/60', selected && 'bg-secondary')}
                >
                  <Bubble letter={String.fromCharCode(65 + i)} filled={selected} square={!single} />
                  <span className="min-w-0"><MarkdownView markdown={opt} /></span>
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
          placeholder="Viết đáp án"
          aria-label="Đáp án"
          autoComplete="off"
          className="hand mt-4 h-12 w-full border-0 border-b-2 border-dotted border-edge bg-transparent px-1 text-xl text-primary outline-none focus:border-solid"
        />
      )}

      {q.questionType === 'essay' && (
        <textarea
          value={typeof answer === 'string' ? answer : ''}
          onChange={(e) => onAnswer(e.target.value || null)}
          rows={8}
          placeholder="Viết bài làm. Công thức đặt trong dấu $, ví dụ $x^2$."
          aria-label="Bài làm tự luận"
          className="ruled mt-4 w-full resize-y border border-edge bg-card px-4 leading-9 outline-none focus:border-primary"
        />
      )}
    </div>
  )
}

/** Ô tròn A, B, C, D trên phiếu trả lời, tô kín bằng bút chì khi chọn. */
export function Bubble({ letter, filled, square, small }: { letter: string; filled: boolean; square?: boolean; small?: boolean }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center border font-bold transition-colors duration-150',
        small ? 'size-[1.15rem] text-[0.65rem]' : 'size-7 text-sm',
        square ? 'rounded-[3px]' : 'rounded-full',
        filled ? 'border-foreground bg-foreground text-card' : 'border-edge text-muted-foreground',
      )}
    >
      {letter}
    </span>
  )
}
