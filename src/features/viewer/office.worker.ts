/// <reference lib="webworker" />
/** Worker đọc file Office: giải nén + phân tích XML ngoài Main Thread (file 20MB không làm đơ giao diện). */
import { parseOffice, type OfficeContent } from './lib/ooxml'

export type OfficeRequest = { id: number; kind: 'docx' | 'xlsx' | 'pptx'; buffer: ArrayBuffer }
export type OfficeResponse = { id: number; ok: true; content: OfficeContent } | { id: number; ok: false; error: string }

self.onmessage = async (e: MessageEvent<OfficeRequest>) => {
  const { id, kind, buffer } = e.data
  try {
    const content = await parseOffice(kind, buffer)
    const images = 'images' in content ? content.images.map((i) => i.bytes.buffer as ArrayBuffer) : []
    // Chuyển quyền sở hữu buffer ảnh thay vì sao chép
    ;(self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, ok: true, content } satisfies OfficeResponse, images)
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : 'Không đọc được file' } satisfies OfficeResponse)
  }
}
