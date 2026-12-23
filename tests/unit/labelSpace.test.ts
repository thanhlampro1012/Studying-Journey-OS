import { describe, expect, it } from 'vitest'
import { forceLayout, type Point } from '@/features/graph/lib/forceLayout'
import { roomOf, spreadLabels, TALL_BOX, WIDE_BOX, type Room } from '@/features/graph/lib/labelSpace'

const BOX = WIDE_BOX
const overlap = (points: Point[], rooms: Room[]) =>
  points.some((a, i) => points.some((b, j) => {
    const ra = rooms[i]
    const rb = rooms[j]
    return j > i && ra && rb && Math.abs(a.x - b.x) < ra.half + rb.half && a.y - ra.up < b.y + rb.down && b.y - rb.up < a.y + ra.down
  }))

describe('spreadLabels', () => {
  const rooms = Array.from({ length: 18 }, (_, i) => roomOf({ kind: i % 5 ? 'note' : 'subject', label: `Trang ghi chú số ${i} khá dài` }, BOX))
  // Mỗi môn nối với bốn trang ghi chú, xếp bằng đúng bố cục lực mà trang Sơ đồ dùng
  const edges = rooms.flatMap((_, i) => (i % 5 ? [[i - (i % 5), i] as const] : []))
  const SEEDS = [1, 7, 42, 2026]

  it.each(SEEDS)('tách hết tên chồng nhau, không đẩy ra ngoài khung (seed %i)', (seed) => {
    const raw = forceLayout(rooms.length, edges, { width: BOX.width, height: BOX.height, seed, padding: 48 })
    const before = structuredClone(raw)
    const after = spreadLabels(raw, rooms, BOX)
    expect(overlap(raw, rooms)).toBe(true)
    expect(overlap(after, rooms)).toBe(false)
    after.forEach((p, i) => {
      const half = rooms[i]?.half ?? 0
      expect(p.x - half).toBeGreaterThanOrEqual(-0.01)
      expect(p.x + half).toBeLessThanOrEqual(BOX.width + 0.01)
    })
    expect(raw).toEqual(before)
  })

  it('khung đứng của điện thoại cắt tên ngắn hơn', () => {
    const node = { kind: 'note', label: 'Định tuyến OSPF trong Mạng máy tính' } as const
    expect(roomOf(node, TALL_BOX).half).toBeLessThan(roomOf(node, WIDE_BOX).half)
  })

  it('đang thoáng thì đứng yên', () => {
    const points = [{ x: 200, y: 100 }, { x: 600, y: 400 }]
    expect(spreadLabels(points, rooms.slice(0, 2), BOX)).toEqual(points)
  })
})
