/** Gọi office.worker.ts dạng Promise; Worker tạo lười và dùng lại. Không có Worker / Worker lỗi -> đọc trên Main Thread. */
import type { OfficeRequest, OfficeResponse } from '../office.worker'
import { parseOffice, type OfficeContent } from './ooxml'

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, { resolve: (c: OfficeContent) => void; reject: (e: Error) => void; fallback: () => Promise<OfficeContent> }>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('../office.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<OfficeResponse>) => {
    const job = pending.get(e.data.id)
    pending.delete(e.data.id)
    if (!job) return
    if (e.data.ok) job.resolve(e.data.content)
    else job.reject(new Error(e.data.error))
  }
  worker.onerror = () => {
    for (const job of pending.values()) job.fallback().then(job.resolve, job.reject)
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

export function parseOfficeInWorker(kind: OfficeRequest['kind'], buffer: ArrayBuffer): Promise<OfficeContent> {
  // Sao chép: buffer gốc còn được cache (TanStack Query) để mở lại
  const copy = buffer.slice(0)
  const fallback = () => parseOffice(kind, buffer)
  if (typeof Worker === 'undefined') return fallback()
  const id = ++seq
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, fallback })
    getWorker().postMessage({ id, kind, buffer: copy } satisfies OfficeRequest, [copy])
  })
}
