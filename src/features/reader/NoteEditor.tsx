/**
 * Một trang ghi chú: viết trên giấy kẻ ngang, xem lại dưới dạng đã trình bày. Tự lưu sau 800ms ngừng gõ; khi đổi
 * trang hoặc rời đi thì lưu ngay phần còn dở (không mất chữ). Phím Tab chèn 2 dấu cách (tiện viết code).
 */
import { useCallback, useLayoutEffect, useEffect, useRef, useState } from 'react'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import type { Note, NotePatch } from '@/types/domain'
import { insertMark, NOTE_MARKS, type NoteMark } from './lib/noteInsert'
import { isQuickCaptureShortcut } from './lib/quickCapture'

const AUTOSAVE_MS = 800

interface Props {
  note: Note
  onSave: (patch: NotePatch) => Promise<unknown>
  onWikiLink: (title: string) => void
  /** Làm thẻ ôn từ đoạn đang bôi đen (chuỗi rỗng = chưa bôi đen gì). */
  onMakeCard: (selection: string) => void
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'
const SAVE_TEXT: Record<SaveState, string> = { saved: 'Đã lưu', dirty: 'Chưa lưu…', saving: 'Đang lưu…', error: 'Chưa lưu được, sẽ thử lại' }

export function NoteEditor({ note, onSave, onWikiLink, onMakeCard }: Props) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.contentMd)
  const [mode, setMode] = useState<'edit' | 'preview'>(note.contentMd ? 'preview' : 'edit')
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const pending = useRef<NotePatch | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const area = useRef<HTMLTextAreaElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const saveRef = useRef(onSave)
  // Cập nhật ref sau khi render (không ghi ref ngay trong render, vì React có thể render nháp rồi bỏ)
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

  /** Ghi nội dung mới rồi đặt lại vùng chọn (React vẽ lại textarea nên phải chờ một khung hình). */
  const write = (text: string, start: number, end: number) => {
    setContent(text)
    schedule({ contentMd: text })
    requestAnimationFrame(() => {
      area.current?.focus()
      area.current?.setSelectionRange(start, end)
    })
  }

  const onTab = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Tab' || e.shiftKey) return
    e.preventDefault()
    const { selectionStart: s, selectionEnd: end } = e.currentTarget
    write(`${content.slice(0, s)}  ${content.slice(end)}`, s + 2, s + 2)
  }

  const insert = (mark: NoteMark) => {
    const el = area.current
    if (!el) return
    const next = insertMark(content, el.selectionStart, el.selectionEnd, mark)
    write(next.text, next.start, next.end)
  }

  const makeCard = () => {
    const el = area.current
    if (mode === 'edit') return onMakeCard(el ? content.slice(el.selectionStart, el.selectionEnd) : '')
    const picked = window.getSelection()
    onMakeCard(picked && page.current?.contains(picked.anchorNode) ? picked.toString() : '')
  }

  const switchTo = (m: 'edit' | 'preview') => {
    if (m === 'preview') void flush()
    setMode(m)
  }

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-card"
      onKeyDown={(e) => {
        if (!isQuickCaptureShortcut(e)) return
        e.preventDefault()
        e.stopPropagation() // Alt+N đang gõ trong ghi chú thì làm thẻ từ ghi chú, không phải từ trang PDF bên cạnh
        makeCard()
      }}
    >
      <div className="px-4 pt-2 sm:px-6">
        {/* textarea để tiêu đề dài tự xuống dòng; Enter thì sang phần nội dung chứ không xuống dòng */}
        <textarea
          rows={1}
          value={title}
          onChange={(e) => {
            const next = e.target.value.replace(/\s*\n\s*/g, ' ')
            setTitle(next)
            if (next.trim()) schedule({ title: next })
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            area.current?.focus()
          }}
          aria-label="Tiêu đề ghi chú"
          className="hand block w-full resize-none bg-transparent pt-1 text-xl leading-9 text-primary outline-none [field-sizing:content]"
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 border-b border-border px-4 sm:px-6">
        <div role="tablist" aria-label="Chế độ ghi chú" className="flex gap-4">
          {(['edit', 'preview'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchTo(m)}
              className={cn('min-h-10 border-b-2 text-sm', mode === m ? 'border-primary font-bold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}
            >
              {m === 'edit' ? 'Viết' : 'Xem'}
            </button>
          ))}
        </div>
        <span className={cn('text-xs', saveState === 'error' ? 'text-destructive' : 'text-muted-foreground')} aria-live="polite">{SAVE_TEXT[saveState]}</span>
        {/* onMouseDown: giữ nguyên đoạn chữ đang bôi đen khi bấm nút */}
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={makeCard} title="Bôi đen một đoạn rồi bấm (Alt+N)" className={cn(button.quiet, '-mr-2.5 ml-auto')}>
          Làm thẻ ôn
        </button>
      </div>

      {mode === 'edit' ? (
        <>
          <div role="toolbar" aria-label="Chèn nhanh" className="flex shrink-0 gap-x-1 overflow-x-auto border-b border-border bg-secondary/50 px-2 sm:px-4">
            {NOTE_MARKS.map(({ mark, label }) => (
              <button key={mark} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(mark)} className="min-h-9 whitespace-nowrap px-2 text-sm text-muted-foreground hover:text-foreground">{label}</button>
            ))}
          </div>
          <textarea
            ref={area}
            value={content}
            onChange={(e) => {
              setContent(e.target.value)
              schedule({ contentMd: e.target.value })
            }}
            onKeyDown={onTab}
            onBlur={() => void flush()}
            spellCheck={false}
            placeholder="Ghi ý chính ở đây."
            aria-label="Nội dung ghi chú"
            className="ruled min-h-0 flex-1 resize-none bg-transparent px-4 text-base leading-7 outline-none [--rule:1.75rem] [background-attachment:local] placeholder:text-muted-foreground sm:px-6"
          />
        </>
      ) : (
        <div ref={page} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6" onDoubleClick={() => setMode('edit')}>
          {content.trim() ? <MarkdownView markdown={content} onWikiLink={onWikiLink} /> : <p className="text-sm text-muted-foreground">Trang này còn trắng. Bấm “Viết” để ghi.</p>}
        </div>
      )}
    </div>
  )
}
