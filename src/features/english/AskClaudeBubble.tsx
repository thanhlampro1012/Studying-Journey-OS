/**
 * Bong bóng "Hỏi Claude" ở góc phải trang Tiếng Anh. Soạn câu hỏi + ngữ cảnh (đang ở tab nào, đoạn đang bôi
 * đen trong app nhúng), chép vào clipboard rồi mở claude.ai ở tab mới, nơi bạn đã đăng nhập Google.
 * Hộp không chặn trang (non-modal): vẫn bôi đen chữ trong app bên dưới được trong lúc hộp mở.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { buildClaudePrompt, claudeChatUrl, QUICK_QUESTIONS } from './lib/claudePrompt'

interface Props {
  place: string
  tab: string
  /** Đọc đoạn đang bôi đen (trong app nhúng nếu cùng origin, hoặc trong StudyOS). */
  readSelection: () => string
}

export function AskClaudeBubble({ place, tab, readSelection }: Props) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [selection, setSelection] = useState('')
  const [useSelection, setUseSelection] = useState(true)
  const [status, setStatus] = useState<string | null>(null)
  const panelId = useId()
  const textRef = useRef<HTMLTextAreaElement>(null)
  const bubbleRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  // Đóng hộp (X / Esc / bấm lại bong bóng) -> trả focus về bong bóng, người dùng bàn phím không bị "lạc"
  useEffect(() => {
    if (wasOpen.current && !open) bubbleRef.current?.focus()
    wasOpen.current = open
  }, [open])

  const toggle = () => {
    if (!open) {
      setSelection(readSelection())
      setStatus(null)
    }
    setOpen(!open)
  }

  const send = () => {
    if (!question.trim()) {
      textRef.current?.focus()
      return
    }
    const prompt = buildClaudePrompt({ question, place, selection: useSelection ? selection : undefined })
    const { url, prefilled } = claudeChatUrl(prompt)
    // Gọi clipboard TRƯỚC window.open: lúc đó trang còn focus nên trình duyệt cho ghi clipboard
    const copied = navigator.clipboard?.writeText(prompt) ?? Promise.reject(new Error('no clipboard'))
    window.open(url, '_blank', 'noopener,noreferrer')
    copied.then(
      () => setStatus(prefilled ? 'Đã mở Claude, câu hỏi điền sẵn trong ô chat.' : 'Câu hỏi dài nên đã chép sẵn. Sang ô chat của Claude nhấn Ctrl + V.'),
      () => setStatus(prefilled ? 'Đã mở Claude, câu hỏi điền sẵn trong ô chat.' : 'Không chép được câu hỏi. Viết ngắn lại rồi thử lần nữa.'),
    )
  }

  return (
    <div className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2 print:hidden">
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-label="Hỏi Claude"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          className="animate-dialog-in w-[22rem] max-w-[calc(100vw-2rem)] space-y-3 rounded-md border border-border bg-card p-4 shadow-soft"
        >
          <header className="flex items-start justify-between gap-2">
            <h2 className="hand text-lg text-primary">Hỏi Claude</h2>
            <button type="button" onClick={() => setOpen(false)} className="press-icon -mr-2 -mt-2 grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Đóng">
              <X className="size-5" aria-hidden />
            </button>
          </header>

          <label className="block text-sm font-medium" htmlFor={`${panelId}-q`}>Bạn muốn hỏi gì?</label>
          <textarea
            id={`${panelId}-q`}
            ref={textRef}
            autoFocus
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && send()}
            placeholder="commute khác travel thế nào?"
            className={cn(field, 'mt-0 resize-y')}
          />
          <ul className="text-sm" aria-label="Câu hỏi hay dùng">
            {(QUICK_QUESTIONS[tab] ?? []).map((q) => (
              <li key={q}><button type="button" onClick={() => setQuestion(q)} className="py-1 text-left text-primary hover:underline">{q}</button></li>
            ))}
          </ul>
          {selection && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={useSelection} onChange={(e) => setUseSelection(e.target.checked)} className="mt-1 accent-primary" />
              <span>Gửi kèm đoạn đang bôi đen: <span className="line-clamp-2 text-muted-foreground">“{selection}”</span></span>
            </label>
          )}
          <button type="button" onClick={send} className={cn(button.main, 'w-full')}>Mở Claude với câu này</button>
          <p role="status" className="text-sm text-muted-foreground">{status ?? 'Claude mở ở cửa sổ mới, dùng tài khoản của bạn. Bấm gửi bên đó thì câu hỏi mới được gửi đi.'}</p>
        </section>
      )}
      <button ref={bubbleRef} type="button" onClick={toggle} aria-expanded={open} aria-controls={panelId} className={cn(button.plain, 'min-h-11 border-border px-4 shadow-soft')}>
        Hỏi Claude
      </button>
    </div>
  )
}
