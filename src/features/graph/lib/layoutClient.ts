/** Gọi graph.worker.ts dạng Promise; Worker tạo lười và dùng lại. Lỗi Worker -> tính trên Main Thread (đồ thị nhỏ). */
import { forceLayout, type LayoutOptions, type Point } from './forceLayout'

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, { resolve: (p: Point[]) => void; fallback: () => Point[] }>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('../graph.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<{ id: number; points: Point[] | null }>) => {
    const job = pending.get(e.data.id)
    pending.delete(e.data.id)
    job?.resolve(e.data.points ?? job.fallback())
  }
  worker.onerror = () => {
    for (const job of pending.values()) job.resolve(job.fallback())
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

export function layoutInWorker(nodeCount: number, edges: Array<[number, number]>, options: LayoutOptions): Promise<Point[]> {
  const fallback = () => forceLayout(nodeCount, edges, options)
  if (typeof Worker === 'undefined') return Promise.resolve(fallback())
  const id = ++seq
  return new Promise((resolve) => {
    pending.set(id, { resolve, fallback })
    getWorker().postMessage({ id, nodeCount, edges, options })
  })
}
