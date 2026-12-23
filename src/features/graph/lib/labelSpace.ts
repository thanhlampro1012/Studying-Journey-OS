/**
 * Dành chỗ cho chữ: bố cục lực chỉ biết các chấm, không biết dưới mỗi chấm còn một dòng tên.
 * Hàm này coi mỗi nút là một ô chữ nhật (hình + tên) rồi đẩy nhẹ các ô chồng nhau ra theo chiều ít phải đi hơn.
 */
import type { Point } from './forceLayout'
import type { GraphNode } from './graphModel'

/** Phần ô chữ nhật lấn ra mỗi phía tính từ tâm nút. */
export interface Room {
  half: number
  up: number
  down: number
}

/** Khung vẽ và cỡ chữ. Điện thoại dùng khung đứng, chữ to hơn, tên cắt ngắn hơn để còn đọc được. */
export interface GraphBox {
  width: number
  height: number
  subject: { size: number; max: number }
  other: { size: number; max: number }
}
export const WIDE_BOX: GraphBox = { width: 900, height: 600, subject: { size: 17, max: 34 }, other: { size: 13, max: 26 } }
export const TALL_BOX: GraphBox = { width: 440, height: 640, subject: { size: 19, max: 24 }, other: { size: 14, max: 19 } }
const GAP = 4

export function roomOf(node: Pick<GraphNode, 'kind' | 'label'>, box: GraphBox): Room {
  if (node.kind === 'mistake') return { half: 9, up: 9, down: 9 } // lỗi sai chỉ hiện tên khi rê tới
  const subject = node.kind === 'subject'
  const { size, max } = subject ? box.subject : box.other
  const half = Math.max(14, Math.min(node.label.length, max) * size * (subject ? 0.31 : 0.27)) // nửa bề ngang; chữ viết tay của tên môn bè hơn
  return subject ? { half, up: 16, down: 25 + size } : { half, up: 11, down: 19 + size }
}

export function spreadLabels(points: readonly Point[], rooms: readonly Room[], box: { width: number; height: number }, rounds = 160): Point[] {
  const out = points.map((p) => ({ ...p }))
  for (let round = 0; round < rounds; round++) {
    let moved = false
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i]
        const b = out[j]
        const ra = rooms[i]
        const rb = rooms[j]
        if (!a || !b || !ra || !rb) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const overX = ra.half + rb.half + GAP - Math.abs(dx)
        const overY = (dy >= 0 ? ra.down + rb.up : rb.down + ra.up) + GAP - Math.abs(dy)
        if (overX <= 0 || overY <= 0) continue
        moved = true
        if (overX < overY) {
          const push = (overX / 2) * (dx >= 0 ? 1 : -1)
          a.x -= push
          b.x += push
        } else {
          const push = (overY / 2) * (dy >= 0 ? 1 : -1)
          a.y -= push
          b.y += push
        }
      }
    }
    out.forEach((p, i) => {
      const r = rooms[i]
      if (!r) return
      p.x = Math.min(box.width - r.half, Math.max(r.half, p.x))
      p.y = Math.min(box.height - r.down, Math.max(r.up, p.y))
    })
    if (!moved) break
  }
  return out
}
