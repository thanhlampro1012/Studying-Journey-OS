/**
 * Word / Excel / PowerPoint đọc trên máy (không gửi file đi đâu): phân tích trong Web Worker rồi hiển thị
 * nội dung chính. Bố cục không giống hệt Office — app nói rõ điều đó và gợi ý mở bằng Drive nếu cần bản gốc.
 */
import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import type { DocBlock, OfficeContent, OfficeImage, Run } from '../lib/ooxml'
import { parseOfficeInWorker } from '../lib/officeClient'
import { DataTable } from './DataTable'

type State = { status: 'loading' } | { status: 'ready'; content: OfficeContent } | { status: 'error'; message: string }

export function OfficeView({ data, kind, name }: { data: ArrayBuffer; kind: 'docx' | 'xlsx' | 'pptx'; name: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    parseOfficeInWorker(kind, data).then(
      (content) => active && setState({ status: 'ready', content }),
      (e: unknown) => active && setState({ status: 'error', message: e instanceof Error ? e.message : 'Không đọc được file' }),
    )
    return () => {
      active = false
    }
  }, [data, kind])

  if (state.status === 'loading') return <p className="p-6 text-sm text-muted-foreground">Đang đọc {name}…</p>
  if (state.status === 'error') return <p className="p-6 text-sm text-destructive">Không đọc được file: {state.message}</p>
  const c = state.content
  if (c.kind === 'docx') return <DocxBody blocks={c.blocks} images={c.images} />
  if (c.kind === 'xlsx') return <XlsxBody content={c} name={name} />
  return <PptxBody content={c} />
}

function useImageUrls(images: OfficeImage[]): string[] {
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const created = images.map((i) => URL.createObjectURL(new Blob([i.bytes as Uint8Array<ArrayBuffer>], { type: i.mime })))
    setUrls(created)
    return () => created.forEach((u) => URL.revokeObjectURL(u))
  }, [images])
  return urls
}

const Note = () => (
  <p className="border-b border-border bg-secondary/40 px-4 py-1.5 text-[11px] text-muted-foreground">
    Hiển thị nội dung chính (chữ, bảng, ảnh) — bố cục có thể khác bản gốc.
  </p>
)

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((r, i) => (
    <span key={i} className={cn('whitespace-pre-wrap', r.bold && 'font-semibold', r.italic && 'italic', r.underline && 'underline')}>
      {r.text}
    </span>
  ))
}

const HEADING = ['', 'text-xl font-semibold', 'text-lg font-semibold', 'text-base font-semibold', 'text-sm font-semibold']

function DocxBody({ blocks, images }: { blocks: DocBlock[]; images: OfficeImage[] }) {
  const urls = useImageUrls(images)
  return (
    <div className="h-full overflow-auto">
      <Note />
      <article className="mx-auto max-w-3xl space-y-3 px-6 py-5 text-sm leading-relaxed">
        {blocks.length === 0 && <p className="text-muted-foreground">Tài liệu không có nội dung chữ.</p>}
        {blocks.map((b, i) => {
          if (b.type === 'heading') {
            const Tag = (`h${Math.min(b.level + 1, 6)}`) as 'h2'
            return (
              <Tag key={i} className={cn('pt-2', HEADING[b.level])}>
                <Runs runs={b.runs} />
              </Tag>
            )
          }
          if (b.type === 'table') {
            return (
              <div key={i} className="overflow-x-auto">
                <table className="min-w-full border-collapse text-xs">
                  <tbody>
                    {b.rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((cell, ci) => (
                          <td key={ci} className="border border-border px-2 py-1 align-top whitespace-pre-wrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
          if (b.type === 'image') return urls[b.image] ? <img key={i} src={urls[b.image]} alt="" className="mx-auto max-h-96 max-w-full" /> : null
          return (
            <p key={i} className={cn(b.list && 'relative pl-5 before:absolute before:left-1 before:content-["•"]')}>
              <Runs runs={b.runs} />
            </p>
          )
        })}
      </article>
    </div>
  )
}

function XlsxBody({ content, name }: { content: Extract<OfficeContent, { kind: 'xlsx' }>; name: string }) {
  const [active, setActive] = useState(0)
  const sheet = content.sheets[active]
  if (!sheet) return <p className="p-6 text-sm text-muted-foreground">Bảng tính trống.</p>
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <DataTable rows={sheet.rows} letters label={`${name} — ${sheet.name}`} />
      </div>
      {sheet.truncated && <p className="border-t border-border px-3 py-1 text-xs text-muted-foreground">Sheet lớn — chỉ hiện 2.000 hàng × 60 cột đầu.</p>}
      {content.sheets.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-t border-border bg-secondary/40 px-2 py-1" role="tablist" aria-label="Các sheet">
          {content.sheets.map((s, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={cn('rounded px-2.5 py-1 text-xs whitespace-nowrap', i === active ? 'bg-card font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground')}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function PptxBody({ content }: { content: Extract<OfficeContent, { kind: 'pptx' }> }) {
  const urls = useImageUrls(content.images)
  return (
    <div className="h-full overflow-auto bg-secondary/30">
      <Note />
      <ol className="mx-auto max-w-3xl space-y-4 p-4">
        {content.slides.map((s, i) => (
          <li key={i} className="rounded-xl border border-border bg-card p-5 shadow-sm" aria-label={`Slide ${i + 1}`}>
            <p className="text-[11px] font-medium text-muted-foreground">Slide {i + 1}</p>
            {s.title && <h2 className="mt-1 text-lg font-semibold">{s.title}</h2>}
            {s.paragraphs.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {s.paragraphs.map((p, pi) => (
                  <li key={pi}>{p}</li>
                ))}
              </ul>
            )}
            {s.images.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {s.images.map((idx) => (urls[idx] ? <img key={idx} src={urls[idx]} alt="" className="max-h-60 max-w-full rounded border border-border" /> : null))}
              </div>
            )}
            {s.notes && <p className="mt-3 border-t border-border pt-2 text-xs whitespace-pre-wrap text-muted-foreground">Ghi chú: {s.notes}</p>}
          </li>
        ))}
        {content.slides.length === 0 && <li className="text-sm text-muted-foreground">Bài trình chiếu trống.</li>}
      </ol>
    </div>
  )
}
