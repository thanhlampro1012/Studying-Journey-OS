/** Gõ nhanh một tài liệu rồi xuất ra tệp PDF, Word hoặc LaTeX, cất luôn trên máy và mở ra xem. */
import { useState, type FormEvent } from 'react'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { useDocumentActions } from '@/features/reader/useReaderData'
import { cn } from '@/lib/cn'
import type { Format } from './lib/createDocument'

export function CreateDocument({ onOpen }: { onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={button.plain}>Tạo tài liệu</button>
      {open && <CreateForm onClose={() => setOpen(false)} onOpen={onOpen} />}
    </>
  )
}

function CreateForm({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [format, setFormat] = useState<Format>('pdf')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const actions = useDocumentActions()

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { createDocument } = await import('./lib/createDocument')
      const file = await createDocument(format, title, text)
      const doc = await actions.add.mutateAsync({ file, subjectId: null })
      onClose()
      onOpen(doc.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa tạo được tài liệu')
      setBusy(false)
    }
  }

  return (
    <Dialog title="Tạo tài liệu" onClose={() => !busy && onClose()}>
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_10rem]">
          <Field label="Tiêu đề"><input autoFocus required maxLength={140} className={field} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Định dạng">
            <select className={field} value={format} onChange={(e) => setFormat(e.target.value as Format)}>
              <option value="pdf">PDF (.pdf)</option>
              <option value="docx">Word (.docx)</option>
              <option value="tex">LaTeX (.tex)</option>
            </select>
          </Field>
        </div>
        <Field label={format === 'tex' ? 'Mã nguồn LaTeX' : 'Nội dung'}>
          <textarea required maxLength={200000} rows={9} className={cn(field, 'resize-y', format === 'tex' && 'font-mono text-sm')} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <footer className="flex justify-end">
          <button type="submit" disabled={busy} className={button.main}>{busy ? 'Đang tạo…' : 'Tạo và mở'}</button>
        </footer>
      </form>
    </Dialog>
  )
}
