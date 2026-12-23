/**
 * Bong bóng "Hỏi Claude" ở góc phải trang Tiếng Anh. Soạn câu hỏi + ngữ cảnh (đang ở tab nào, đoạn đang bôi
 * đen trong app nhúng), chép vào clipboard rồi mở claude.ai ở tab mới, nơi bạn đã đăng nhập Google.
 * Hộp không chặn trang (non-modal): vẫn bôi đen chữ trong app bên dưới được trong lúc hộp mở.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { MessageCircleQuestion, Send, X } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
import { useTourStore } from '@/features/demo-tour/tourStore'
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
  // Guest Mode còn thẻ Tour ở cùng góc -> đẩy bong bóng lên trên để không chồng nhau
  // (gọi cả 2 hook vô điều kiện, không đặt sau && để đúng quy tắc hook)
  const tourShown = useTourStore((s) => s.tour.status !== 'dismissed')
  const isGuest = useRepository().mode !== 'cloud'
  const tourVisible = tourShown && isGuest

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
      () => setStatus(prefilled ? 'Đã mở Claude với câu hỏi điền sẵn (cũng đã chép vào clipboard).' : 'Câu hỏi dài: đã chép vào clipboard, nhấn Ctrl + V trong ô chat của Claude.'),
      () => setStatus(prefilled ? 'Đã mở Claude với câu hỏi điền sẵn.' : 'Không chép được vào clipboard. Hãy rút gọn câu hỏi rồi thử lại.'),
    )
  }

  return (
    <div className={cn('fixed right-4 z-40 flex flex-col items-end gap-2 print:hidden', tourVisible ? 'bottom-[7.5rem]' : 'bottom-[4.5rem]')}>
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-label="Hỏi Claude"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          className="w-[22rem] max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-border bg-card p-4 shadow-soft animate-dialog-in"
        >
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Hỏi Claude</h2>
            <button type="button" onClick={() => setOpen(false)} className="press-icon rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Đóng">
              <X className="size-4" aria-hidden />
            </button>
          </header>
          <p className="text-xs text-muted-foreground">
            Ngữ cảnh: <span className="text-foreground">{place}</span>. Mở claude.ai bằng tài khoản bạn đã đăng nhập, không tốn thêm phí.
          </p>

          {selection && (
            <label className="flex items-start gap-2 rounded-md border border-border bg-background p-2 text-xs">
              <input type="checkbox" checked={useSelection} onChange={(e) => setUseSelection(e.target.checked)} className="mt-0.5" />
              <span>
                Kèm đoạn đang bôi đen: <span className="line-clamp-2 italic text-muted-foreground">“{selection}”</span>
              </span>
            </label>
          )}

          <div className="flex flex-wrap gap-1.5">
            {(QUICK_QUESTIONS[tab] ?? []).map((q) => (
              <button key={q} type="button" onClick={() => setQuestion(q)} className="rounded-full border border-border px-2.5 py-1 text-xs hover:border-primary hover:text-primary">
                {q}
              </button>
            ))}
          </div>

          <label className="block text-xs font-medium" htmlFor={`${panelId}-q`}>
            Câu hỏi của bạn
          </label>
          <textarea
            id={`${panelId}-q`}
            ref={textRef}
            autoFocus
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && send()}
            placeholder="Ví dụ: 'commute' khác 'travel' thế nào?"
            className="w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={send}
            className="pressable flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Send className="size-4" aria-hidden /> Chép & mở Claude <kbd className="ml-1 hidden text-[11px] opacity-80 sm:inline">Ctrl Enter</kbd>
          </button>
          {status && (
            <p role="status" className="text-xs text-muted-foreground">
              {status}
            </p>
          )}
        </section>
      )}
      <button
        ref={bubbleRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="press-icon flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium shadow-soft hover:border-primary"
      >
        <MessageCircleQuestion className="size-4 text-primary" aria-hidden /> Hỏi Claude
      </button>
    </div>
  )
}
