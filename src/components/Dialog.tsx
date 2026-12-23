/** Hộp thoại dùng thẻ <dialog> của trình duyệt: tự giữ focus bên trong, Esc để đóng, trả focus về nút cũ. */
import { cloneElement, isValidElement, useEffect, useId, useRef, type AriaAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface Props {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  className?: string
}

export function Dialog({ title, onClose, children, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  // Portal: hộp thoại mở từ bìa vở không bị ăn theo màu chữ sáng của bìa
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClose={() => !ref.current?.open && onClose()}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={cn('animate-enter m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-md border border-border bg-card p-0 text-card-foreground shadow-soft backdrop:bg-black/45', className)}
    >
      <div className="p-5 sm:p-6">
        <header className="mb-4 flex items-start justify-between gap-3">
          <h2 id={id} className="hand text-xl leading-snug text-primary">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="press-icon -mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
            <X className="size-5" aria-hidden />
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}

export const field = 'mt-1 block min-h-10 w-full rounded-md border border-edge bg-background px-3 py-1.5 text-base outline-none focus:border-primary disabled:opacity-50'

/** Ô nhập có nhãn. Gợi ý và lỗi nằm ngoài nhãn: trình đọc màn hình đọc tên ô trước, rồi mới tới phần giải thích. */
export function Field({ label, error, hint, children, className }: { label: string; error?: string | undefined; hint?: ReactNode; children: ReactNode; className?: string }) {
  const noteId = useId()
  const note = error || hint
  const described = note && isValidElement<AriaAttributes>(children) ? cloneElement(children, { 'aria-describedby': noteId, 'aria-invalid': error ? true : undefined }) : children
  return (
    <div className={className}>
      <label className="block text-sm font-medium">
        {label}
        {described}
      </label>
      {note && <p id={noteId} className={cn('mt-1 text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>{note}</p>}
    </div>
  )
}
