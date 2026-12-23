/** Một bài thuật toán trong sổ: bấm để mở ghi chú, độ phức tạp và lời giải đã chép. */
import { useState } from 'react'
import { button } from '@/components/paper'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { cn } from '@/lib/cn'
import type { AlgoProblem, AlgoStatus } from '@/types/domain'
import { codeFence, platformLabel, statusLabel } from './lib/algoStats'
import { useAlgoActions } from './useAlgo'

interface Props {
  problem: AlgoProblem
  onEdit: () => void
  onNotice: (text: string) => void
}

const TONE: Record<AlgoStatus, string> = { todo: 'text-muted-foreground', attempted: 'text-warning', needs_review: 'text-destructive', solved: 'text-success' }

export function AlgoItem({ problem: p, onEdit, onNotice }: Props) {
  const [open, setOpen] = useState(false)
  const actions = useAlgoActions()

  const toCard = () =>
    actions.toCard.mutate(p, {
      onSuccess: () => onNotice('Đã có thẻ giải lại trong Ôn thẻ'),
      onError: (e) => onNotice(`Không tạo được thẻ: ${e.message}`),
    })
  const remove = () => window.confirm(`Xóa bài "${p.title}"?`) && actions.remove.mutate(p.id)
  const level = [p.rating !== null && `độ khó ${p.rating}`, p.wrongAttempts > 0 && `sai ${p.wrongAttempts} lần`].filter(Boolean).join(', ')
  const summary = [p.tags.slice(0, 4).join(', '), level && `(${level})`].filter(Boolean).join(' ')
  const facts = [
    platformLabel(p.platform),
    p.timeComplexity && `thời gian ${p.timeComplexity}`,
    p.spaceComplexity && `bộ nhớ ${p.spaceComplexity}`,
    p.solvedAt && `giải xong ngày ${new Date(p.solvedAt).toLocaleDateString('vi-VN')}`,
  ].filter(Boolean)

  return (
    <li>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="grid w-full grid-cols-[1fr_auto] items-baseline gap-x-4 px-5 py-3 text-left hover:bg-secondary/60 sm:grid-cols-[5.5rem_1fr_auto]">
        <span className="hidden truncate text-sm tabular-nums text-muted-foreground sm:block">{p.externalId}</span>
        <span className="min-w-0">
          <span className="font-semibold [overflow-wrap:anywhere]">{p.title}</span>
          <span className="block text-sm text-muted-foreground">
            {summary}
          </span>
        </span>
        <span className={cn('text-sm font-semibold', TONE[p.status])}>{statusLabel(p.status)}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-dashed border-border px-5 pb-4 pt-3">
          <p className="text-sm text-muted-foreground">{facts.join(', ')}.</p>
          {p.notesMd && <MarkdownView markdown={p.notesMd} />}
          {p.snippetCode ? <MarkdownView markdown={codeFence(p.snippetCode)} /> : <p className="text-sm text-muted-foreground">Chưa chép lời giải. Bấm “Sửa” để dán vào đây.</p>}
          <div className="-ml-2.5 flex flex-wrap items-center gap-1">
            {p.url && <a href={p.url} target="_blank" rel="noreferrer noopener" className={button.quiet}>Mở đề</a>}
            <button type="button" onClick={toCard} disabled={actions.toCard.isPending} className={button.quiet}>Làm thẻ giải lại</button>
            <button type="button" onClick={onEdit} className={button.quiet}>Sửa</button>
            <button type="button" onClick={remove} className={cn(button.quiet, 'ml-auto text-muted-foreground hover:text-destructive')}>Xóa bài</button>
          </div>
        </div>
      )}
    </li>
  )
}
