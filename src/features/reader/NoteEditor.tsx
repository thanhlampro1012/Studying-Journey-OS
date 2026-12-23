/**
 * Soạn ghi chú Markdown + LaTeX + code. Autosave sau 800ms ngừng gõ; khi đổi ghi chú hoặc
 * rời trang thì lưu ngay phần còn dở (không mất chữ). Phím Tab chèn 2 dấu cách (tiện viết code).
 */
import { useCallback, useLayoutEffect, useEffect, useRef, useState } from 'react'
import { Eye, PenLine } from 'lucide-react'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { cn } from '@/lib/cn'
import type { Note, NotePatch } from '@/types/domain'

const AUTOSAVE_MS = 800

interface Props {
  note: Note
  onSave: (patch: NotePatch) => Promise<unknown>
  onWikiLink: (title: string) => void
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

export function NoteEditor({ note, onSave, onWikiLink }: Props) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.contentMd)
  const [mode, setMode] = useState<'edit' | 'preview'>(note.contentMd ? 'preview' : 'edit')
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const pending = useRef<NotePatch | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const saveRef = useRef(onSave)
  // Cập nhật ref sau khi render (không ghi ref ngay trong render — React có thể render nháp rồi bỏ)
  useLayoutEffect(() => {
    saveRef.current = onSave
  })

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const patch = pending.current
    if (!patch) return
    pending.current = null
    setSaveState('saving')
    try {
      await saveRef.current(patch)
      setSaveState(pending.current ? 'dirty' : 'saved')
    } catch {
      pending.current = { ...patch, ...(pending.current ?? {}) } // giữ lại để thử lần sau (ưu tiên chữ gõ sau)
      setSaveState('error')
    }
  }, [])

  // Lưu phần dở khi đổi ghi chú / rời trang
  useEffect(() => () => void flush(), [flush])

  const schedule = (patch: NotePatch) => {
    pending.current = { ...pending.current, ...patch }
    setSaveState('dirty')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), AUTOSAVE_MS)
  }

  const onTab = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Tab' || e.shiftKey) return
    e.preventDefault()
    const el = e.currentTarget
    const { selectionStart: s, selectionEnd: end } = el
    const next = `${content.slice(0, s)}  ${content.slice(end)}`
    setContent(next)
    schedule({ contentMd: next })
    requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2))
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (e.target.value.trim()) schedule({ title: e.target.value })
          }}
          aria-label="Tiêu đề ghi chú"
          className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
        />
        <span
          className={cn('shrink-0 text-[11px]', saveState === 'error' ? 'text-destructive' : 'text-muted-foreground')}
          aria-live="polite"
        >
          {{ saved: 'Đã lưu', dirty: 'Chưa lưu…', saving: 'Đang lưu…', error: 'Lỗi lưu — sẽ thử lại' }[saveState]}
        </span>
        <div className="flex rounded-lg bg-secondary p-0.5" role="tablist" aria-label="Chế độ ghi chú">
          {(['edit', 'preview'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                if (m === 'preview') void flush()
                setMode(m)
              }}
              className={cn('flex items-center gap-1 rounded-md px-2 py-1 text-xs', mode === m ? 'bg-card text-foreground shadow' : 'text-muted-foreground')}
            >
              {m === 'edit' ? <PenLine className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
              {m === 'edit' ? 'Viết' : 'Xem'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'edit' ? (
        <textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value)
            schedule({ contentMd: e.target.value })
          }}
          onKeyDown={onTab}
          onBlur={() => void flush()}
          spellCheck={false}
          placeholder={'## Ý chính\n- Công thức: $E = mc^2$, khối: $$\\sum_{i=1}^n i$$\n- Liên kết: [[Tên ghi chú khác]]\n\n```cpp\nint main() {}\n```'}
          aria-label="Nội dung ghi chú (Markdown)"
          className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground/50"
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-4" onDoubleClick={() => setMode('edit')}>
          {content.trim() ? (
            <MarkdownView markdown={content} onWikiLink={onWikiLink} />
          ) : (
            <p className="text-sm text-muted-foreground">Ghi chú trống — bấm “Viết” (hoặc nhấp đúp) để bắt đầu.</p>
          )}
        </div>
      )}
    </div>
  )
}
