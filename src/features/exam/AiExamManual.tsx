/**
 * Cách chép dán qua claude.ai (miễn phí, chạy ở mọi chế độ): chép lời nhờ, mở claude.ai, người dùng đính kèm tài liệu
 * ở đó, rồi dán JSON Claude trả lời về đây để app kiểm tra và lưu. Không có gì rời máy cho tới khi bạn tự gửi.
 */
import { useState } from 'react'
import { Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { CLAUDE_NEW_CHAT } from '@/features/english/lib/claudePrompt'
import { cn } from '@/lib/cn'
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
    <section aria-label="Tạo đề qua claude.ai" className="border-t border-border pt-4 text-sm">
      <p className="font-bold">Làm trên claude.ai bằng tài khoản của bạn</p>
      <ol className="mt-3 list-decimal space-y-4 pl-5">
        <li>
          Chép lời nhờ rồi dán vào ô chat của Claude (Ctrl + V).
          <button type="button" onClick={() => void copyAndOpen()} className={cn(button.plain, 'mt-1.5 flex')}>Chép và mở claude.ai</button>
          {copied === 'ok' && <p role="status" className="mt-1 text-success">Đã chép. Sang claude.ai dán vào là được.</p>}
          {copied === 'failed' && (
            <details open className="mt-1">
              <summary className="cursor-pointer text-destructive">Trình duyệt không cho chép tự động, bạn chép tay đoạn này nhé.</summary>
              <textarea readOnly value={prompt} aria-label="Prompt để chép" className={cn(field, 'h-32 font-mono text-xs')} />
            </details>
          )}
        </li>
        <li>
          {files.length > 0 ? 'Đính kèm các tệp này vào cùng tin nhắn rồi gửi.' : 'Gửi tin nhắn.'}
          {files.length > 0 && (
            <ul className="mt-1" aria-label="File cần đính kèm">
              {files.map((f) => (
                <li key={f.id} className="flex items-center gap-2 border-b border-border">
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{f.fileName}</span>
                  <button type="button" onClick={() => void download(f)} className={button.quiet} aria-label={`Tải ${f.fileName}`}>Tải về</button>
                </li>
              ))}
            </ul>
          )}
        </li>
        <li>
          <Field label="Chép cả khối trả lời của Claude, dán vào đây">
            <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder='{ "status": "ok", "questions": [ ... ] }' className={cn(field, 'h-28 font-mono text-xs')} />
          </Field>
        </li>
      </ol>
      <button type="button" disabled={busy || !answer.trim()} onClick={() => onSubmit(answer)} className={cn(button.main, 'mt-3')}>Kiểm tra và lưu đề</button>
    </section>
  )
}
