import { describe, expect, it } from 'vitest'
import { forceLayout, toIndexedEdges } from '@/features/graph/lib/forceLayout'

const box = { width: 800, height: 500, padding: 20, iterations: 200 }
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

describe('forceLayout', () => {
  it('cùng seed -> cùng bố cục (đồ thị không "nhảy" mỗi lần mở)', () => {
    const edges: Array<[number, number]> = [[0, 1], [1, 2], [3, 4]]
    expect(forceLayout(6, edges, { ...box, seed: 7 })).toEqual(forceLayout(6, edges, { ...box, seed: 7 }))
  })

  it('mọi điểm nằm trong khung (trừ lề) và không có NaN', () => {
    const pts = forceLayout(30, [[0, 1], [0, 2], [5, 6]], { ...box, seed: 3 })
    for (const p of pts) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true)
      expect(p.x).toBeGreaterThanOrEqual(19.99)
      expect(p.x).toBeLessThanOrEqual(780.01)
      expect(p.y).toBeGreaterThanOrEqual(19.99)
      expect(p.y).toBeLessThanOrEqual(480.01)
    }
  })

  it('nút nối với nhau nằm gần hơn trung bình các cặp không nối', () => {
    // Hai cụm tam giác rời nhau
    const edges: Array<[number, number]> = [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]]
    const pts = forceLayout(6, edges, { ...box, seed: 11 })
    const p = (i: number) => pts[i] ?? { x: 0, y: 0 }
    const linked = edges.reduce((s, [a, b]) => s + dist(p(a), p(b)), 0) / edges.length
    const cross = [0, 1, 2].flatMap((a) => [3, 4, 5].map((b) => dist(p(a), p(b))))
    expect(linked).toBeLessThan(cross.reduce((s, d) => s + d, 0) / cross.length)
  })

  it('trường hợp biên: 0 và 1 nút; toIndexedEdges bỏ cạnh trỏ tới nút không tồn tại', () => {
    expect(forceLayout(0, [], box)).toEqual([])
    expect(forceLayout(1, [], box)).toEqual([{ x: 400, y: 250 }])
    expect(toIndexedEdges(['a', 'b'], [{ source: 'a', target: 'b' }, { source: 'a', target: 'z' }])).toEqual([[0, 1]])
  })
})
