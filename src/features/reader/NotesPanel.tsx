/** Cột ghi chú bên phải trang Đọc và ghi: chọn, tạo, xóa trang ghi chú của môn đang học. */
import { useEffect, useState } from 'react'
import { BlankPage, button } from '@/components/paper'
import { field } from '@/components/Dialog'
import { cn } from '@/lib/cn'
import { normalizeVi } from '@/lib/search'
import { buildCaptureDraft, type CaptureDraft } from './lib/quickCapture'
import { NoteEditor } from './NoteEditor'
import { QuickCaptureDialog } from './QuickCaptureDialog'
import { useNoteActions, useNotes } from './useReaderData'

interface Props {
  subjectId: string | null
  /** Ghi chú cần mở (từ Ctrl+K), được ưu tiên kể cả khi khác môn với tài liệu đang mở. */
  focusNoteId?: string | null
}

export function NotesPanel({ subjectId, focusNoteId = null }: Props) {
  const notes = useNotes(subjectId)
  const allNotes = useNotes(null) // để mở [[wiki-link]] sang ghi chú môn khác
  const actions = useNoteActions()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<CaptureDraft | null>(null)

  const list = notes.data ?? []
  const selected = list.find((n) => n.id === selectedId) ?? allNotes.data?.find((n) => n.id === selectedId) ?? list[0] ?? null

  // Đổi môn -> bỏ chọn ghi chú cũ (tự chọn ghi chú mới nhất của môn mới), trừ khi Ctrl+K yêu cầu mở một ghi chú cụ thể
  useEffect(() => setSelectedId(focusNoteId), [subjectId, focusNoteId])

  const createNote = async (title = 'Ghi chú mới') => {
    const note = await actions.create.mutateAsync({ subjectId, title, contentMd: '' })
    setSelectedId(note.id)
  }

  const openWikiLink = (title: string) => {
    const key = normalizeVi(title)
    const target = allNotes.data?.find((n) => normalizeVi(n.title) === key)
    if (target) setSelectedId(target.id)
    else if (window.confirm(`Chưa có trang ghi chú "${title}". Tạo mới?`)) void createNote(title)
  }

  const deleteNote = () => {
    if (!selected || !window.confirm(`Xóa trang ghi chú "${selected.title}"? Xóa rồi không lấy lại được.`)) return
    actions.remove.mutate(selected.id)
    setSelectedId(null)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-1.5">
        <select value={selected?.id ?? ''} onChange={(e) => setSelectedId(e.target.value || null)} aria-label="Chọn ghi chú" className={cn(field, 'mt-0 min-h-9 min-w-0 flex-1 basis-40 text-sm')}>
          {list.length === 0 && <option value="">Chưa có trang nào</option>}
          {list.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          {selected && !list.some((n) => n.id === selected.id) && <option value={selected.id}>{selected.title} (môn khác)</option>}
        </select>
        <button type="button" onClick={() => void createNote()} className={cn(button.plain, 'shrink-0')}>Trang mới</button>
        <button type="button" onClick={deleteNote} disabled={!selected} aria-label="Xóa ghi chú" className={cn(button.quiet, 'shrink-0 text-muted-foreground hover:text-destructive')}>Xóa</button>
      </div>

      {selected ? (
        <NoteEditor
          key={selected.id}
          note={selected}
          onSave={(patch) => actions.update.mutateAsync({ id: selected.id, patch })}
          onWikiLink={openWikiLink}
          onMakeCard={(text) => setDraft(buildCaptureDraft(text))}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto bg-card">
          {!notes.isPending && <BlankPage title="Môn này chưa có trang ghi chú" action={<button type="button" onClick={() => void createNote()} className={button.main}>Viết trang đầu tiên</button>} />}
        </div>
      )}
      {draft && selected && (
        <QuickCaptureDialog
          draft={draft}
          origin={{ sourceType: 'flashcard', sourceRefId: selected.id, sourcePage: null, subjectId: selected.subjectId }}
          from={selected.title}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  )
}
