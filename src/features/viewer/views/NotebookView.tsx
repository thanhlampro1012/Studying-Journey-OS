import { useMemo } from 'react'
import { z } from 'zod'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { decodeText } from '../lib/textFile'

const source = z.union([z.string(), z.array(z.string()).transform((lines) => lines.join(''))])
const output = z.object({
  text: source.optional(), data: z.object({ 'text/plain': source.optional() }).optional(),
  ename: z.string().optional(), evalue: z.string().optional(),
})
const notebook = z.object({ cells: z.array(z.object({ cell_type: z.string(), source, outputs: z.array(output).optional() })) })
export default function NotebookView({ data }: { data: ArrayBuffer }) {
  const cells = useMemo(() => {
    if (data.byteLength > 8_000_000) return null
    try { return notebook.parse(JSON.parse(decodeText(data))).cells } catch { return null }
  }, [data])
  if (!cells) return <p className="p-4">Tệp notebook bị hỏng hoặc lớn hơn 8 MB.</p>
  return <div className="h-full space-y-4 overflow-auto p-4">{cells.slice(0, 500).map((cell, i) => <section key={i}>
    {cell.cell_type === 'markdown' ? <MarkdownView markdown={cell.source.slice(0, 100000)} /> : <pre className="overflow-auto rounded bg-secondary p-3">{cell.source.slice(0, 100000)}</pre>}
    {cell.outputs?.slice(0, 40).map((result, j) => {
      const value = result.text ?? result.data?.['text/plain'] ?? [result.ename, result.evalue].filter(Boolean).join(': ')
      return value && <pre key={j} className="overflow-auto whitespace-pre-wrap border-l-2 border-border px-3">{value.slice(0, 100000)}</pre>
    })}
  </section>)}{cells.length > 500 && <p>Chỉ hiện 500 ô đầu.</p>}</div>
}
