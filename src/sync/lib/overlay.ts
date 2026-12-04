/**
 * Read-your-writes: chồng các mutation CHƯA gửi lên dữ liệu đọc từ server.
 * Không có bước này, ngay sau khi sửa (lúc offline hoặc khi chưa flush xong) TanStack Query tải lại
 * danh sách từ server -> chỗ vừa sửa "biến mất" rồi mới hiện lại.
 */
import type { QueuedMutation, SyncEntity } from './mutation'

interface WithId {
  id: string
}

/**
 * @param toEntity dựng bản ghi đầy đủ từ payload của mutation insert (null nếu payload không hợp lệ)
 * @param applyPatch áp payload của mutation update lên bản ghi hiện có
 */
export function overlayPending<T extends WithId>(
  rows: readonly T[],
  pending: readonly QueuedMutation[],
  entity: SyncEntity,
  toEntity: (payload: Record<string, unknown>, m: QueuedMutation) => T | null,
  applyPatch: (row: T, payload: Record<string, unknown>, m: QueuedMutation) => T,
): T[] {
  const mine = pending.filter((m) => m.entity === entity && m.status === 'pending')
  if (mine.length === 0) return [...rows]

  const byId = new Map(rows.map((r) => [r.id, r]))
  const order = rows.map((r) => r.id)
  for (const m of mine) {
    const current = byId.get(m.recordId)
    if (m.op === 'delete') {
      byId.delete(m.recordId)
    } else if (m.op === 'insert') {
      const created = toEntity(m.payload, m)
      if (created && !current) {
        byId.set(created.id, created)
        order.unshift(created.id) // bản mới tạo lên đầu (như sắp theo thời gian mới nhất)
      }
    } else if (current) {
      byId.set(m.recordId, applyPatch(current, m.payload, m))
    }
  }
  return order.flatMap((id) => {
    const row = byId.get(id)
    return row ? [row] : []
  })
}

/** Gộp patch nông: bỏ qua key có giá trị `undefined`. */
export function mergeDefined<T extends Record<string, unknown>>(row: T, patch: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...row }
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) out[k] = v
  return out as T
}
