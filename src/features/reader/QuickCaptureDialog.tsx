/**
 * Hộp thoại Quick Capture: tạo thẻ SM-2 từ trang PDF đang đọc (Alt+N).
 * Ctrl+Enter = lưu, Esc = đóng. Thẻ ghi nhớ tài liệu + số trang để sau này mở lại đúng chỗ.
 */
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Layers, X } from 'lucide-react'
import { NewReviewCardSchema } from '@/types/cards'
import { useCreateCard } from './useCards'
import type { CaptureDraft } from './lib/quickCapture'

interface Props {
  draft: CaptureDraft
  docId: string
  docName: string
  page: number
  subjectId: string | null
  onClose: (created: boolean) => void
}

const fieldClass =
  'mt-1.5 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 font-mono text-[13px] outline-none focus:border-primary'

export function QuickCaptureDialog({ draft, docId, docName, page, subjectId, onClose }: Props) {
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
    const parsed = NewReviewCardSchema.safeParse({
      subjectId,
      sourceType: 'pdf_capture',
      sourceRefId: docId,
      sourcePage: page,
      frontMd: front,
      backMd: back,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Thẻ chưa hợp lệ')
      return
    }
    try {
      await create.mutateAsync(parsed.data)
      onClose(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được thẻ')
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose(false)
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center scrim p-4" onMouseDown={() => onClose(false)}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="qc-title"
        onSubmit={(e) => void submit(e)}
        onKeyDown={onKeyDown}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <div className="flex items-start gap-3">
          <Layers className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 id="qc-title" className="font-semibold">
              Tạo thẻ ôn tập
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {docName} · trang {page}
            </p>
          </div>
          <button type="button" onClick={() => onClose(false)} className="rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="Đóng">
            <X className="size-4" />
          </button>
        </div>

        <label className="mt-4 block text-sm font-medium">
          Mặt trước <span className="font-normal text-muted-foreground">(câu hỏi / thuật ngữ)</span>
          <textarea ref={frontRef} value={front} onChange={(e) => setFront(e.target.value)} rows={2} className={fieldClass} placeholder="VD: Subnet /26 có bao nhiêu host?" />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Mặt sau <span className="font-normal text-muted-foreground">(đáp án — hỗ trợ Markdown, $LaTeX$)</span>
          <textarea ref={backRef} value={back} onChange={(e) => setBack(e.target.value)} rows={4} className={fieldClass} placeholder="VD: $2^{6} - 2 = 62$ host" />
        </label>

        {error && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-4 flex items-center justify-end gap-2">
          <span className="mr-auto text-[11px] text-muted-foreground">Ctrl+Enter để lưu</span>
          <button type="button" onClick={() => onClose(false)} className="rounded-lg px-3 py-1.5 text-sm hover:bg-secondary">
            Hủy
          </button>
          <button type="submit" disabled={create.isPending} className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            {create.isPending ? 'Đang lưu…' : 'Lưu thẻ'}
          </button>
        </div>
      </form>
    </div>
  )
}
