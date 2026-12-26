/** Một lỗi sai trong danh sách: bấm để mở chi tiết (đề, cách sai, cách đúng). */
import { useState } from 'react'
import { Link } from 'react-router'
import { BookOpenText, CheckCircle2, ChevronDown, Layers, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { buildReaderPageUrl, formatPageAnchorLabel } from '@/features/reader/lib/pageAnchor'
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

const iconBtn = 'flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground'

export function MistakeItem({ mistake: m, subjectName, onEdit, onNotice }: Props) {
  const [open, setOpen] = useState(false)
  const actions = useMistakeActions()

  const toggleMastered = () => actions.update.mutate({ id: m.id, patch: { mastered: !m.mastered } })
  const toCard = () =>
    actions.toCard.mutate(m, {
      onSuccess: () => onNotice('Đã thêm vào lịch ôn thẻ'),
      onError: (e) => onNotice(`Không tạo được thẻ: ${e.message}`),
    })
  const remove = () => window.confirm(`Xóa lỗi "${m.title}"?`) && actions.remove.mutate(m.id)
  const pageUrl = buildReaderPageUrl({ docId: m.sourceDocId, page: m.sourcePage, subjectId: m.subjectId })
  const pageLabel = formatPageAnchorLabel(m.sourcePage)

  return (
    <li className={cn('rounded-xl border border-border bg-card', m.mastered && 'opacity-60')}>
      <div className="flex w-full items-start gap-2 p-4">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <div className="min-w-0 flex-1">
            <p className={cn('font-medium', m.mastered && 'line-through')}>{m.title}</p>
            <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
              <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-destructive">{rootCauseLabel(m.rootCause)}</span>
              <span className="rounded bg-secondary px-1.5 py-0.5">{m.chapterTag}</span>
              {subjectName && <span className="rounded bg-secondary px-1.5 py-0.5">{subjectName}</span>}
              {m.sourceAttemptId && <span className="rounded bg-primary/15 px-1.5 py-0.5 text-primary">Từ bài thi thử</span>}
            </p>
          </div>
          <ChevronDown className={cn('mt-1 size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        {pageUrl && pageLabel && (
          <Link
            to={pageUrl}
            className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/12 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/20"
            title="Nhảy thẳng tới đúng trang bài giảng trong Split Reader"
          >
            <BookOpenText className="size-3" aria-hidden /> {pageLabel}
          </Link>
        )}
      </div>

      {open && (
        <div className="space-y-3 border-t border-border px-4 pb-3 pt-3 text-sm">
          <Section title="Đề bài / tình huống" md={m.problemMd} />
          {m.wrongApproachMd && <Section title="Cách đã làm sai" md={m.wrongApproachMd} tone="text-destructive" />}
          <Section title="Cách làm đúng" md={m.correctSolutionMd} tone="text-success" />
          <div className="flex flex-wrap gap-1 border-t border-border pt-2">
            <button type="button" onClick={toggleMastered} className={iconBtn}>
              {m.mastered ? <RotateCcw className="size-3.5" aria-hidden /> : <CheckCircle2 className="size-3.5" aria-hidden />}
              {m.mastered ? 'Mở lại' : 'Đã khắc phục'}
            </button>
            <button type="button" onClick={toCard} disabled={actions.toCard.isPending} className={iconBtn}>
              <Layers className="size-3.5" aria-hidden /> Tạo thẻ ôn
            </button>
            <button type="button" onClick={onEdit} className={iconBtn}>
              <Pencil className="size-3.5" aria-hidden /> Sửa
            </button>
            <button type="button" onClick={remove} className={cn(iconBtn, 'ml-auto hover:text-destructive')} aria-label="Xóa lỗi sai">
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

function Section({ title, md, tone }: { title: string; md: string; tone?: string }) {
  return (
    <div>
      <p className={cn('mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground', tone)}>{title}</p>
      <MarkdownView markdown={md} />
    </div>
  )
}
