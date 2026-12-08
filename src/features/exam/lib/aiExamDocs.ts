/**
 * Chuẩn bị tài liệu trong kho (IndexedDB) để gửi cho Claude qua Edge Function.
 *  - PDF, ảnh: gửi nguyên file (base64) — Claude đọc được cả hình, bảng, công thức trong PDF.
 *  - Word / PowerPoint / Excel: trích chữ bằng parser Office sẵn có (chạy trong Worker).
 *  - Markdown, code, CSV, JSON, văn bản: gửi dạng chữ.
 * Loại khác (video, ZIP...) bị bỏ qua kèm lý do để người dùng biết.
 */
import type { LocalDocument } from '@/features/reader/lib/localDocuments'
import { detectKind } from '@/features/viewer/lib/fileKind'
import type { OfficeContent } from '@/features/viewer/lib/ooxml'
import { decodeText } from '@/features/viewer/lib/textFile'

/** Giới hạn của Claude API là 32 MB/request; base64 làm to thêm ~1/3 -> chừa an toàn. */
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024
export const MAX_TEXT_CHARS = 300_000

export type AiDocument =
  | { name: string; kind: 'pdf'; mediaType: 'application/pdf'; data: string }
  | { name: string; kind: 'image'; mediaType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'; data: string }
  | { name: string; kind: 'text'; mediaType: 'text/plain'; data: string }

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' } as const
const TEXT_KINDS = new Set(['markdown', 'text', 'code', 'csv', 'json', 'html'])

/** Nội dung Office -> văn bản thuần, giữ tiêu đề / bảng / slide để Claude hiểu cấu trúc. */
export function flattenOffice(content: OfficeContent): string {
  if (content.kind === 'docx') {
    return content.blocks
      .map((b) => {
        if (b.type === 'heading') return `${'#'.repeat(Math.min(6, Math.max(1, b.level)))} ${b.runs.map((r) => r.text).join('')}`
        if (b.type === 'paragraph') return `${b.list ? '- ' : ''}${b.runs.map((r) => r.text).join('')}`
        if (b.type === 'table') return b.rows.map((r) => `| ${r.join(' | ')} |`).join('\n')
        return ''
      })
      .filter((s) => s.trim())
      .join('\n\n')
  }
  if (content.kind === 'pptx') {
    return content.slides
      .map((s, i) => [`## Slide ${i + 1}${s.title ? `: ${s.title}` : ''}`, ...s.paragraphs, s.notes ? `Ghi chú: ${s.notes}` : ''].filter(Boolean).join('\n'))
      .join('\n\n')
  }
  return content.sheets.map((s) => [`## Sheet ${s.name}`, ...s.rows.map((r) => r.join('\t'))].join('\n')).join('\n\n')
}

export function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const CHUNK = 0x8000 // tránh "Maximum call stack" với file lớn
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(binary)
}

const clip = (text: string) => (text.length > MAX_TEXT_CHARS ? `${text.slice(0, MAX_TEXT_CHARS)}\n…(đã cắt bớt phần cuối)` : text)

interface Deps {
  getData: (id: string) => Promise<ArrayBuffer | null>
  parseOffice: (kind: 'docx' | 'xlsx' | 'pptx', buffer: ArrayBuffer) => Promise<OfficeContent>
}

export type PreparedDocs = { docs: AiDocument[]; skipped: string[]; totalBytes: number }

/** Đọc từng tài liệu đã chọn; vượt tổng dung lượng thì dừng và báo bỏ qua phần còn lại. */
export async function prepareDocuments(selected: readonly LocalDocument[], deps: Deps): Promise<PreparedDocs> {
  const docs: AiDocument[] = []
  const skipped: string[] = []
  let totalBytes = 0
  for (const doc of selected) {
    const data = await deps.getData(doc.id)
    if (!data) {
      skipped.push(`${doc.name}: không còn trong kho trên máy`)
      continue
    }
    const kind = detectKind(doc.fileName, doc.mimeType ?? '', new Uint8Array(data, 0, Math.min(data.byteLength, 4096)))
    let next: AiDocument | null = null
    if (kind === 'pdf') next = { name: doc.fileName, kind: 'pdf', mediaType: 'application/pdf', data: toBase64(data) }
    else if (kind === 'image') {
      const ext = doc.fileName.split('.').pop()?.toLowerCase() ?? ''
      const mediaType = IMAGE_TYPES[ext as keyof typeof IMAGE_TYPES]
      if (mediaType) next = { name: doc.fileName, kind: 'image', mediaType, data: toBase64(data) }
    } else if (kind === 'docx' || kind === 'pptx' || kind === 'xlsx') {
      next = { name: doc.fileName, kind: 'text', mediaType: 'text/plain', data: clip(flattenOffice(await deps.parseOffice(kind, data))) }
    } else if (TEXT_KINDS.has(kind)) {
      next = { name: doc.fileName, kind: 'text', mediaType: 'text/plain', data: clip(decodeText(data)) }
    }
    if (!next) {
      skipped.push(`${doc.name}: Claude chưa đọc được loại file này (hãy dùng PDF, Word, PowerPoint, ảnh hoặc văn bản)`)
      continue
    }
    const size = next.kind === 'text' ? next.data.length : data.byteLength
    if (totalBytes + size > MAX_TOTAL_BYTES) {
      skipped.push(`${doc.name}: vượt tổng 20 MB cho một lần tạo đề`)
      continue
    }
    totalBytes += size
    docs.push(next)
  }
  return { docs, skipped, totalBytes }
}
