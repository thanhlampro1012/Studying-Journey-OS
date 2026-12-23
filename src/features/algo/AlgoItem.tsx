/** Một bài thuật toán: bấm để mở Snippet Vault (ghi chú, độ phức tạp, code). */
import { useState } from 'react'
import { ChevronDown, ExternalLink, Layers, Pencil, Trash2 } from 'lucide-react'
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

const STATUS_TONE: Record<AlgoStatus, string> = {
  todo: 'bg-secondary text-muted-foreground',
  attempted: 'bg-warning/15 text-warning',
  needs_review: 'bg-destructive/15 text-destructive',
  solved: 'bg-success/15 text-success',
}

const iconBtn = 'flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground'

export function AlgoItem({ problem: p, onEdit, onNotice }: Props) {
  const [open, setOpen] = useState(false)
  const actions = useAlgoActions()

  const toCard = () =>
    actions.toCard.mutate(p, {
      onSuccess: () => onNotice('Đã lên lịch giải lại trong Ôn thẻ'),
      onError: (e) => onNotice(`Không tạo được thẻ: ${e.message}`),
    })
  const remove = () => window.confirm(`Xóa bài "${p.title}"?`) && actions.remove.mutate(p.id)
  const complexity = [p.timeComplexity && `Thời gian ${p.timeComplexity}`, p.spaceComplexity && `Bộ nhớ ${p.spaceComplexity}`].filter(Boolean).join(' · ')

  return (
    <li className="rounded-xl border border-border bg-card">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {p.externalId && <span className="mr-2 font-mono text-xs text-muted-foreground">{p.externalId}</span>}
            {p.title}
          </p>
          <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
            <span className={cn('rounded px-1.5 py-0.5', STATUS_TONE[p.status])}>{statusLabel(p.status)}</span>
            {p.rating !== null && <span className="rounded bg-secondary px-1.5 py-0.5 tabular-nums" title="Độ khó (rating Codeforces)">{p.rating}</span>}
            {p.wrongAttempts > 0 && <span className="rounded bg-secondary px-1.5 py-0.5">{p.wrongAttempts} lần sai</span>}
            {p.tags.slice(0, 4).map((t) => (
              <span key={t} className="rounded bg-secondary px-1.5 py-0.5">
                {t}
              </span>
            ))}
            {p.snippetCode && <span className="rounded bg-primary/15 px-1.5 py-0.5 text-primary">Có snippet</span>}
          </p>
        </div>
        <ChevronDown className={cn('mt-1 size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div className="space-y-3 border-t border-border px-4 pb-3 pt-3 text-sm">
          <p className="text-xs text-muted-foreground">
            {platformLabel(p.platform)}
            {complexity && ` · ${complexity}`}
            {p.solvedAt && ` · AC ngày ${new Date(p.solvedAt).toLocaleDateString('vi-VN')}`}
          </p>
          {p.notesMd && <MarkdownView markdown={p.notesMd} />}
          {p.snippetCode ? (
            <MarkdownView markdown={codeFence(p.snippetCode)} />
          ) : (
            <p className="text-xs text-muted-foreground">Chưa có snippet — bấm “Sửa” để lưu template lời giải vào Snippet Vault.</p>
          )}
          <div className="flex flex-wrap gap-1 border-t border-border pt-2">
            {p.url && (
              <a href={p.url} target="_blank" rel="noreferrer noopener" className={iconBtn}>
                <ExternalLink className="size-3.5" aria-hidden /> Mở đề
              </a>
            )}
            <button type="button" onClick={toCard} disabled={actions.toCard.isPending} className={iconBtn}>
              <Layers className="size-3.5" aria-hidden /> Lên lịch giải lại
            </button>
            <button type="button" onClick={onEdit} className={iconBtn}>
              <Pencil className="size-3.5" aria-hidden /> Sửa
            </button>
            <button type="button" onClick={remove} className={cn(iconBtn, 'ml-auto hover:text-destructive')} aria-label="Xóa bài">
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
