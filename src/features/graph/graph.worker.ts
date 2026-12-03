/// <reference lib="webworker" />
/**
 * Web Worker: chạy forceLayout (O(n²) mỗi vòng) ngoài Main Thread. Vài trăm ghi chú x 300 vòng
 * là hàng chục triệu phép tính — để trên Main Thread sẽ làm đơ trang và rè âm thanh Focus Dock.
 */
import { forceLayout, type LayoutOptions, type Point } from './lib/forceLayout'

interface LayoutRequest {
  id: number
  nodeCount: number
  edges: Array<[number, number]>
  options: LayoutOptions
}

declare const self: DedicatedWorkerGlobalScope

self.onmessage = (e: MessageEvent<LayoutRequest>) => {
  const { id, nodeCount, edges, options } = e.data
  try {
    const points: Point[] = forceLayout(nodeCount, edges, options)
    self.postMessage({ id, points })
  } catch {
    self.postMessage({ id, points: null })
  }
}
