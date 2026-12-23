/** Cột ghi chú bên phải Split Reader: chọn / tạo / xóa ghi chú của môn đang học. */
import { useEffect, useState } from 'react'
import { FilePlus2, Trash2 } from 'lucide-react'
import { normalizeVi } from '@/lib/search'
import { NoteEditor } from './NoteEditor'
import { useNoteActions, useNotes } from './useReaderData'

interface Props {
  subjectId: string | null
  /** Ghi chú cần mở (từ Ctrl+K) — được ưu tiên kể cả khi khác môn với tài liệu đang mở. */
  focusNoteId?: string | null
}

export function NotesPanel({ subjectId, focusNoteId = null }: Props) {
  const notes = useNotes(subjectId)
  const allNotes = useNotes(null) // để mở [[wiki-link]] sang ghi chú môn khác
  const actions = useNoteActions()
  const [selectedId, setSelectedId] = useState<string | null>(null)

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
    else if (window.confirm(`Chưa có ghi chú "${title}". Tạo mới?`)) void createNote(title)
  }

  const deleteNote = () => {
    if (!selected || !window.confirm(`Xóa ghi chú "${selected.title}"? Không thể hoàn tác.`)) return
    actions.remove.mutate(selected.id)
    setSelectedId(null)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
        <select
          value={selected?.id ?? ''}
          onChange={(e) => setSelectedId(e.target.value || null)}
          aria-label="Chọn ghi chú"
          className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm"
        >
          {list.length === 0 && <option value="">Chưa có ghi chú</option>}
          {list.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
          {selected && !list.some((n) => n.id === selected.id) && <option value={selected.id}>↗ {selected.title}</option>}
        </select>
        <button
          type="button"
          onClick={() => void createNote()}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-secondary"
          title="Ghi chú mới"
        >
          <FilePlus2 className="size-4" aria-hidden /> Mới
        </button>
        <button type="button" onClick={deleteNote} disabled={!selected} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive disabled:opacity-30" aria-label="Xóa ghi chú">
          <Trash2 className="size-4" />
        </button>
      </div>

      {selected ? (
        <NoteEditor
          key={selected.id}
          note={selected}
          onSave={(patch) => actions.update.mutateAsync({ id: selected.id, patch })}
          onWikiLink={openWikiLink}
        />
      ) : (
        <button
          type="button"
          onClick={() => void createNote()}
          className="m-4 flex-1 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground"
        >
          {notes.isPending ? 'Đang tải…' : 'Chưa có ghi chú cho môn này — bấm để tạo'}
        </button>
      )}
    </div>
  )
}
