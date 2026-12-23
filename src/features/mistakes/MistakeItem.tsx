/** Một lỗi sai: tên lỗi, lời phê bút đỏ về nguyên nhân, bấm để xem chỗ sai và cách làm đúng. */
import { useState } from 'react'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import type { Mistake } from '@/types/domain'
import { rootCauseLabel } from './lib/mistakes'
import { useMistakeActions } from './useMistakes'

interface Props {
  mistake: Mistake
  subjectName: string | null
  onEdit: () => void
  onNotice: (text: string) => void
}

export function MistakeItem({ mistake: m, subjectName, onEdit, onNotice }: Props) {
  const [open, setOpen] = useState(false)
  const actions = useMistakeActions()

  const toggleMastered = () => actions.update.mutate({ id: m.id, patch: { mastered: !m.mastered } })
  const toCard = () =>
    actions.toCard.mutate(m, {
      onSuccess: () => onNotice('Đã thêm vào xấp thẻ ôn'),
      onError: (e) => onNotice(`Không tạo được thẻ: ${e.message}`),
    })
  const remove = () => window.confirm(`Xóa lỗi "${m.title}"?`) && actions.remove.mutate(m.id)

  const where = [subjectName, m.chapterTag === 'General' ? null : m.chapterTag, m.sourceAttemptId ? 'từ bài thi thử' : null].filter(Boolean).join(', ')

  return (
    <li className="relative rounded-md border border-border bg-card shadow-sheet">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="grid w-full gap-x-6 px-5 py-3 text-left hover:bg-secondary/50 sm:grid-cols-[1fr_auto]">
        <span className="min-w-0">
          <span className={cn('block font-bold [overflow-wrap:anywhere]', m.mastered && 'font-medium text-muted-foreground line-through decoration-2')}>{m.title}</span>
          <span className="block text-sm text-muted-foreground">{where}</span>
        </span>
        {m.mastered ? (
          <span className="hand self-center text-lg text-success">đã sửa</span>
        ) : (
          <span className="hand self-center text-lg text-destructive">{rootCauseLabel(m.rootCause).toLocaleLowerCase('vi')}</span>
        )}
      </button>

      {open && (
        <div className="animate-fade-in space-y-4 border-t border-border px-5 pb-4 pt-4">
          <Section title="Đề bài" md={m.problemMd} />
          {m.wrongApproachMd && <Section title="Mình đã làm" md={m.wrongApproachMd} mark="wrong" />}
          <Section title="Làm đúng" md={m.correctSolutionMd} mark="right" />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={toggleMastered} className={m.mastered ? button.plain : button.main}>{m.mastered ? 'Mở lại lỗi này' : 'Đã hiểu, đánh dấu sửa xong'}</button>
            <button type="button" onClick={toCard} disabled={actions.toCard.isPending} className={button.plain}>Làm thẻ ôn</button>
            <button type="button" onClick={onEdit} className={button.quiet}>Sửa</button>
            <button type="button" onClick={remove} className={button.quiet} aria-label="Xóa lỗi sai">Xóa</button>
          </div>
        </div>
      )}
    </li>
  )
}

/** Dấu sai và dấu đúng vẽ như nét bút chấm bài. */
const MARK = {
  wrong: { path: 'M5 5 19 19M19 5 5 19', tone: 'text-destructive' },
  right: { path: 'M3 13l6 7L22 3', tone: 'text-success' },
} as const

function Section({ title, md, mark }: { title: string; md: string; mark?: keyof typeof MARK }) {
  return (
    <div className="grid grid-cols-[1.5rem_1fr] gap-x-3">
      {mark ? (
        <svg viewBox="0 0 24 24" className={cn('size-6', MARK[mark].tone)} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={MARK[mark].path} /></svg>
      ) : (
        <span />
      )}
      <div className="min-w-0">
        <p className={cn('text-sm font-bold', mark && MARK[mark].tone)}>{title}</p>
        <MarkdownView markdown={md} />
      </div>
    </div>
  )
}
