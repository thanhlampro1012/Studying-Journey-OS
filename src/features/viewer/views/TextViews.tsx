/**
 * Văn bản / code / Markdown / JSON / CSV / HTML. Dùng lại bộ hiển thị của ghi chú (MarkdownView, CodeBlock)
 * nên cùng giao diện, cùng tô màu shiki, cùng chặn XSS.
 */
import { useMemo, useState } from 'react'
import { Code2, Eye } from 'lucide-react'
import { CodeBlock } from '@/components/markdown/CodeBlock'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { cn } from '@/lib/cn'
import { codeLanguage } from '../lib/fileKind'
import { decodeText, parseCsv, prettyJson } from '../lib/textFile'
import { DataTable } from './DataTable'

/** Quá ngưỡng này thì không tô màu (shiki chạy trên Main Thread, file rất dài sẽ khựng). */
const HIGHLIGHT_LIMIT = 150_000
const DISPLAY_LIMIT = 2_000_000

function useText(data: ArrayBuffer) {
  return useMemo(() => {
    const full = decodeText(data)
    return { text: full.slice(0, DISPLAY_LIMIT), cut: full.length > DISPLAY_LIMIT }
  }, [data])
}

const CutNotice = ({ cut }: { cut: boolean }) =>
  cut ? <p className="px-4 pb-2 text-xs text-muted-foreground">File rất dài — chỉ hiện 2 triệu ký tự đầu. Tải file về để xem đầy đủ.</p> : null

export function CodeView({ data, name, lang }: { data: ArrayBuffer; name: string; lang?: string }) {
  const { text, cut } = useText(data)
  const language = text.length <= HIGHLIGHT_LIMIT ? (lang ?? codeLanguage(name)) : undefined
  return (
    <div className="h-full overflow-auto px-3">
      <CodeBlock code={text} lang={language} />
      <CutNotice cut={cut} />
    </div>
  )
}

export function MarkdownFileView({ data }: { data: ArrayBuffer }) {
  const { text, cut } = useText(data)
  const [source, setSource] = useState(false)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ViewToggle source={source} onChange={setSource} />
      <div className="min-h-0 flex-1 overflow-auto px-5 py-4">{source ? <CodeBlock code={text} lang="markdown" /> : <MarkdownView markdown={text} />}</div>
      <CutNotice cut={cut} />
    </div>
  )
}

export function JsonView({ data }: { data: ArrayBuffer }) {
  const { text } = useText(data)
  const pretty = useMemo(() => prettyJson(text), [text])
  return (
    <div className="h-full overflow-auto px-3">
      {pretty.error && <p className="pt-3 text-xs text-destructive">JSON không hợp lệ: {pretty.error}</p>}
      <CodeBlock code={pretty.text} lang={pretty.text.length <= HIGHLIGHT_LIMIT ? 'json' : undefined} />
    </div>
  )
}

export function CsvView({ data, name }: { data: ArrayBuffer; name: string }) {
  const { text } = useText(data)
  const parsed = useMemo(() => parseCsv(text, name.toLowerCase().endsWith('.tsv') ? '\t' : undefined), [text, name])
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <DataTable rows={parsed.rows} header label={`Bảng ${name}`} />
      </div>
      {parsed.truncated && <p className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground">Chỉ hiện 5.000 hàng đầu.</p>}
    </div>
  )
}

/**
 * HTML: hiển thị trong iframe `sandbox=""` (KHÔNG chạy script, không cùng origin, không điều hướng trang cha)
 * -> xem được bố cục mà file lạ không thể đụng tới dữ liệu của app. Có nút xem mã nguồn.
 */
export function HtmlView({ data, name }: { data: ArrayBuffer; name: string }) {
  const { text } = useText(data)
  const [source, setSource] = useState(false)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ViewToggle source={source} onChange={setSource} />
      <div className="min-h-0 flex-1">
        {source ? (
          <div className="h-full overflow-auto px-3">
            <CodeBlock code={text} lang={undefined} />
          </div>
        ) : (
          <iframe title={name} srcDoc={text} sandbox="" className="h-full w-full border-0 bg-white" />
        )}
      </div>
    </div>
  )
}

function ViewToggle({ source, onChange }: { source: boolean; onChange: (v: boolean) => void }) {
  const tab = (active: boolean) =>
    cn('flex items-center gap-1 rounded-md px-2 py-1 text-xs transition', active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')
  return (
    <div className="flex justify-end border-b border-border px-2 py-1">
      <div className="flex gap-0.5 rounded-lg bg-secondary p-0.5" role="group" aria-label="Chế độ xem">
        <button type="button" aria-pressed={!source} className={tab(!source)} onClick={() => onChange(false)}>
          <Eye className="size-3.5" aria-hidden /> Xem
        </button>
        <button type="button" aria-pressed={source} className={tab(source)} onClick={() => onChange(true)}>
          <Code2 className="size-3.5" aria-hidden /> Mã nguồn
        </button>
      </div>
    </div>
  )
}
