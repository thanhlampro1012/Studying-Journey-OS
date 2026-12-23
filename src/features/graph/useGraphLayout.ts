/**
 * Tính vị trí nút trong Web Worker mỗi khi CẤU TRÚC đồ thị đổi (thêm/bớt nút, cạnh).
 * Sửa nội dung ghi chú không đổi cấu trúc -> không tính lại, đồ thị đứng yên.
 */
import { useEffect, useMemo, useState } from 'react'
import { toIndexedEdges, type Point } from './lib/forceLayout'
import type { KnowledgeGraph } from './lib/graphModel'
import { layoutInWorker } from './lib/layoutClient'

export const GRAPH_VIEWBOX = { width: 900, height: 600 } as const
const LAYOUT_SEED = 2026

export function useGraphLayout(graph: Pick<KnowledgeGraph, 'nodes' | 'edges'> | null): Map<string, Point> | null {
  // Sắp khóa để thứ tự nút không phụ thuộc thứ tự danh sách (vd. sắp theo updatedAt) -> bố cục ổn định
  const structure = useMemo(() => {
    if (!graph) return null
    const keys = graph.nodes.map((n) => n.key).sort()
    const edges = toIndexedEdges(keys, graph.edges)
    return { keys, edges, signature: `${keys.join(',')}#${edges.map(([a, b]) => `${a}-${b}`).join(',')}` }
  }, [graph])

  const [result, setResult] = useState<{ signature: string; positions: Map<string, Point> } | null>(null)
  const doneSignature = result?.signature

  useEffect(() => {
    // Cấu trúc y hệt lần trước (vd. chỉ sửa nội dung ghi chú) -> không tính lại
    if (!structure || structure.signature === doneSignature) return
    let cancelled = false
    void layoutInWorker(structure.keys.length, structure.edges, { ...GRAPH_VIEWBOX, seed: LAYOUT_SEED, padding: 48 }).then((points) => {
      if (cancelled) return
      const positions = new Map<string, Point>()
      structure.keys.forEach((k, i) => {
        const p = points[i]
        if (p) positions.set(k, p)
      })
      setResult({ signature: structure.signature, positions })
    })
    return () => {
      cancelled = true
    }
  }, [structure, doneSignature])

  // Giữ hình cũ trong lúc tính hình mới (chỉ trả null ở lần đầu)
  return result?.positions ?? null
}
