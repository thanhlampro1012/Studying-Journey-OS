/**
 * Cách chép–dán claude.ai (miễn phí, chạy ở mọi chế độ): chép prompt, mở claude.ai, người dùng đính kèm tài liệu
 * ở đó, rồi dán JSON Claude trả lời về đây để app kiểm tra và lưu. Không có gì rời máy cho tới khi bạn tự gửi.
 */
import { useState } from 'react'
import { ClipboardCopy, Download, ExternalLink } from 'lucide-react'
import { CLAUDE_NEW_CHAT } from '@/features/english/lib/claudePrompt'
import type { LocalDocument } from '@/features/reader/lib/localDocuments'

interface Props {
  prompt: string
  files: readonly LocalDocument[]
  getData: (id: string) => Promise<ArrayBuffer | null>
  busy: boolean
  onSubmit: (text: string) => void
}

export function AiExamManual({ prompt, files, getData, busy, onSubmit }: Props) {
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null)
  const [answer, setAnswer] = useState('')

  const copyAndOpen = async () => {
    try {
      // Chép TRƯỚC khi mở tab mới: mở tab làm trang mất focus -> trình duyệt từ chối clipboard
      await navigator.clipboard.writeText(prompt)
      setCopied('ok')
    } catch {
      setCopied('failed')
    }
    window.open(CLAUDE_NEW_CHAT, '_blank', 'noopener')
  }

  const download = async (doc: LocalDocument) => {
    const data = await getData(doc.id)
    if (!data) return
    const url = URL.createObjectURL(new Blob([data], { type: doc.mimeType ?? 'application/octet-stream' }))
    Object.assign(document.createElement('a'), { href: url, download: doc.fileName }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section aria-label="Tạo đề qua claude.ai" className="space-y-3 rounded-lg border border-border bg-background/40 p-3 text-sm">
      <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
        <li>Bấm nút dưới để chép prompt và mở claude.ai, rồi dán (Ctrl+V) vào ô chat.</li>
        <li>Đính kèm {files.length} file bên dưới vào cùng tin nhắn (tải về máy nếu bạn chưa có), rồi gửi.</li>
        <li>Chép nguyên khối JSON Claude trả lời, dán vào ô cuối và bấm "Kiểm tra & lưu đề".</li>
      </ol>
      <button type="button" onClick={() => void copyAndOpen()} className="pressable flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 hover:bg-secondary">
        <ClipboardCopy className="size-4" aria-hidden /> Chép prompt & mở claude.ai <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
      {copied === 'ok' && <p role="status" className="text-success">Đã chép prompt. Dán vào claude.ai bằng Ctrl+V.</p>}
      {copied === 'failed' && (
        <details open className="text-muted-foreground">
          <summary className="cursor-pointer text-destructive">Trình duyệt chặn chép tự động — hãy chép tay đoạn dưới.</summary>
          <textarea readOnly value={prompt} aria-label="Prompt để chép" className="mt-2 h-32 w-full rounded-md border border-border bg-background p-2 font-mono text-xs" />
        </details>
      )}

      {files.length > 0 && (
        <ul className="space-y-1" aria-label="File cần đính kèm">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate">{f.fileName}</span>
              <button type="button" onClick={() => void download(f)} className="press-icon flex items-center gap-1 rounded px-2 py-1 text-xs text-primary hover:bg-secondary" aria-label={`Tải ${f.fileName}`}>
                <Download className="size-3.5" aria-hidden /> Tải
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="block">
        <span className="text-muted-foreground">Câu trả lời JSON của Claude</span>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder='{ "status": "ok", "questions": [ ... ] }'
          className="mt-1 h-28 w-full rounded-md border border-border bg-background p-2 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        />
      </label>
      <button type="button" disabled={busy || !answer.trim()} onClick={() => onSubmit(answer)}
        className="pressable rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground disabled:opacity-50">
        Kiểm tra & lưu đề
      </button>
    </section>
  )
}
