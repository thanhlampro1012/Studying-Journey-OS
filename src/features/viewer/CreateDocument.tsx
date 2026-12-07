import { useState, useRef, useEffect, type FormEvent } from 'react'
import { useDocumentActions } from '@/features/reader/useReaderData'
import type { Format } from './lib/createDocument'

export function CreateDocument({ onOpen }: { onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [format, setFormat] = useState<Format>('pdf')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const actions = useDocumentActions()
  useEffect(() => { if (open) dialog.current?.showModal() }, [open])
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { createDocument } = await import('./lib/createDocument')
      const file = await createDocument(format, title, text)
      const doc = await actions.add.mutateAsync({ file, subjectId: null })
      setOpen(false)
      setText('')
      setTitle('')
      onOpen(doc.id)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Tạo tài liệu thất bại') }
    finally { setBusy(false) }
  }
  const field = 'mt-1 block w-full rounded border border-border bg-background p-2'
  return <>
    <button type="button" onClick={() => setOpen(true)} className="rounded border border-border px-3 py-2 text-sm">Tạo tài liệu</button>
    {open && <dialog ref={dialog} aria-label="Tạo tài liệu" onCancel={(e) => { if (busy) e.preventDefault() }} onClose={() => setOpen(false)}
      className="m-auto w-[min(32rem,94vw)] rounded-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/50">
      <form onSubmit={(e) => void submit(e)} className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Tạo tài liệu</h2>
        <label className="block">Tiêu đề<input required maxLength={140} className={field} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block">Định dạng<select className={field} value={format} onChange={(e) => setFormat(e.target.value as Format)}>
          <option value="pdf">PDF (.pdf)</option><option value="tex">LaTeX (.tex)</option><option value="docx">Word (.docx)</option>
        </select></label>
        <label className="block">{format === 'tex' ? 'Mã nguồn LaTeX' : 'Nội dung'}<textarea required maxLength={200000} rows={8} className={field} value={text} onChange={(e) => setText(e.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={() => setOpen(false)}>Đóng</button>
        <button disabled={busy} className="rounded bg-primary px-4 py-2 text-primary-foreground">{busy ? 'Đang tạo…' : 'Tạo và mở'}</button></div>
      </form>
    </dialog>}
  </>
}
