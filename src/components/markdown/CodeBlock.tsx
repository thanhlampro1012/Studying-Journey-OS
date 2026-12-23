import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { highlightCode, normalizeLang } from '@/lib/markdown/highlighter'

/** Code block: hiện chữ thường ngay, tô màu khi shiki tải xong (không chặn render). */
export function CodeBlock({ code, lang }: { code: string; lang: string | undefined }) {
  const resolved = normalizeLang(lang)
  const [html, setHtml] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!resolved) return
    let active = true
    highlightCode(code, resolved)
      .then((out) => active && setHtml(out))
      .catch(() => {
        /* tải shiki lỗi (offline lần đầu): giữ chữ thường */
      })
    return () => {
      active = false
    }
  }, [code, resolved])

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="group/code relative my-3 overflow-hidden rounded-lg border border-border bg-secondary/50 text-[13px]">
      <div className="flex items-center justify-between border-b border-border px-3 py-1 text-[11px] text-muted-foreground">
        <span className="font-mono">{lang ?? 'text'}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="flex items-center gap-1 press-icon rounded px-1.5 py-0.5 hover:bg-secondary hover:text-foreground"
          aria-label="Sao chép code"
        >
          {copied ? <Check className="size-3.5 animate-pop text-success" /> : <Copy className="size-3.5" />}
          {copied ? 'Đã chép' : 'Copy'}
        </button>
      </div>
      {html ? (
        // HTML do shiki sinh ra, mã nguồn đã được escape -> an toàn
        <div className="overflow-x-auto p-3 [&_pre]:!bg-transparent" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className="overflow-x-auto p-3 font-mono">
          <code>{code}</code>
        </pre>
      )}
    </div>
  )
}
