/**
 * Tính vị trí nút trong Web Worker mỗi khi CẤU TRÚC đồ thị đổi (thêm/bớt nút, cạnh).
 * Sửa nội dung ghi chú không đổi cấu trúc -> không tính lại, đồ thị đứng yên.
 */
import { useEffect, useMemo, useState } from 'react'
import { toIndexedEdges, type Point } from './lib/forceLayout'
import type { KnowledgeGraph } from './lib/graphModel'
import { roomOf, spreadLabels, type GraphBox } from './lib/labelSpace'
import { layoutInWorker } from './lib/layoutClient'

const LAYOUT_SEED = 2026
/** Quá nhiều nút thì tên chồng nhau là khó tránh, phóng to để đọc. */
const MAX_SPREAD = 300

export function useGraphLayout(graph: Pick<KnowledgeGraph, 'nodes' | 'edges'> | null, box: GraphBox): Map<string, Point> | null {
  // Sắp khóa để thứ tự nút không phụ thuộc thứ tự danh sách (vd. sắp theo updatedAt) -> bố cục ổn định
  const structure = useMemo(() => {
    if (!graph) return null
    const keys = graph.nodes.map((n) => n.key).sort()
    const edges = toIndexedEdges(keys, graph.edges)
    const byKey = new Map(graph.nodes.map((n) => [n.key, roomOf(n, box)]))
    const rooms = keys.map((k) => byKey.get(k) ?? { half: 10, up: 10, down: 10 })
    return { keys, edges, rooms, signature: `${keys.join(',')}#${edges.map(([a, b]) => `${a}-${b}`).join(',')}` }
  }, [graph, box])

  const [result, setResult] = useState<{ signature: string; positions: Map<string, Point> } | null>(null)
  const doneSignature = result?.signature

  useEffect(() => {
    // Cấu trúc y hệt lần trước (vd. chỉ sửa nội dung ghi chú) -> không tính lại
    if (!structure || structure.signature === doneSignature) return
    let cancelled = false
    void layoutInWorker(structure.keys.length, structure.edges, { width: box.width, height: box.height, seed: LAYOUT_SEED, padding: Math.round(box.width / 18) }).then((raw) => {
      if (cancelled) return
      const points = raw.length <= MAX_SPREAD ? spreadLabels(raw, structure.rooms, box) : raw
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
  }, [structure, doneSignature, box])

  // Giữ hình cũ trong lúc tính hình mới (chỉ trả null ở lần đầu)
  return result?.positions ?? null
}
