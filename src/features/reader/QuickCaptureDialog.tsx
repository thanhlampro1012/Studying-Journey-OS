/**
 * Làm một thẻ ôn từ trang PDF đang đọc hoặc từ trang ghi chú (Alt+N). Ctrl+Enter = lưu, Esc = đóng.
 * Thẻ nhớ nơi sinh ra nó để lúc ôn mở lại được đúng chỗ.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { NewReviewCardSchema, type NewReviewCard } from '@/types/cards'
import type { CaptureDraft } from './lib/quickCapture'
import { useCreateCard } from './useCards'

interface Props {
  draft: CaptureDraft
  origin: Pick<NewReviewCard, 'sourceType' | 'sourceRefId' | 'sourcePage' | 'subjectId'>
  /** Tên tài liệu hoặc trang ghi chú, hiện cho người dùng biết thẻ lấy từ đâu. */
  from: string
  onClose: (created: boolean) => void
}

export function QuickCaptureDialog({ draft, origin, from, onClose }: Props) {
  const [front, setFront] = useState(draft.frontMd)
  const [back, setBack] = useState(draft.backMd)
  const [error, setError] = useState<string | null>(null)
  const frontRef = useRef<HTMLTextAreaElement>(null)
  const backRef = useRef<HTMLTextAreaElement>(null)
  const create = useCreateCard()

  // Đưa con trỏ vào ô còn trống (thường là ô người dùng cần tự viết)
  useEffect(() => {
    const target = draft.frontMd && !draft.backMd ? backRef.current : frontRef.current
    target?.focus()
  }, [draft])

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    const parsed = NewReviewCardSchema.safeParse({ ...origin, frontMd: front, backMd: back })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Thẻ chưa hợp lệ')
    try {
      await create.mutateAsync(parsed.data)
      onClose(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được thẻ')
    }
  }

  return (
    <Dialog title="Làm thẻ ôn" onClose={() => onClose(false)}>
      <form onSubmit={(e) => void submit(e)} onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && void submit()} className="space-y-4">
        <p className="-mt-2 text-sm text-muted-foreground">Lấy từ {from}</p>
        <Field label="Mặt trước, câu hỏi">
          <textarea ref={frontRef} value={front} onChange={(e) => setFront(e.target.value)} rows={2} className={cn(field, 'resize-y')} placeholder="Subnet /26 có bao nhiêu host?" />
        </Field>
        <Field label="Mặt sau, đáp án">
          <textarea ref={backRef} value={back} onChange={(e) => setBack(e.target.value)} rows={4} className={cn(field, 'resize-y')} placeholder="$2^{6} - 2 = 62$ host" />
        </Field>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <footer className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">Ctrl + Enter để lưu</span>
          <button type="submit" disabled={create.isPending} className={button.main}>{create.isPending ? 'Đang lưu…' : 'Lưu thẻ'}</button>
        </footer>
      </form>
    </Dialog>
  )
}
