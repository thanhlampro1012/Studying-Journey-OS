/**
 * Offline Sync — mô hình "thay đổi chờ gửi" (mutation) + các quy tắc thuần, test được.
 *
 * Outbox-first: thao tác ghi đi vào hàng đợi IndexedDB TRƯỚC, Sync Engine đẩy lên server SAU.
 * - UI phản hồi ngay, mất mạng không mất dữ liệu, thứ tự ghi luôn được giữ (FIFO theo `seq`).
 * - Mỗi bản ghi chỉ có tối đa 1 mutation chờ (đã gộp): sửa 10 lần lúc offline = gửi 1 lần.
 */
import { z } from 'zod'

export const SyncEntitySchema = z.enum([
  'notes',
  'focus_sessions',
  'sm2_cards',
  'mistake_vault',
  'subjects',
  'study_tasks',
  'exam_attempts',
  'exam_banks',
  'algo_problems',
  'timetable_slots',
])
export type SyncEntity = z.infer<typeof SyncEntitySchema>

export const MutationOpSchema = z.enum(['insert', 'update', 'delete'])
export type MutationOp = z.infer<typeof MutationOpSchema>

export const QueuedMutationSchema = z.object({
  /** Tự tăng trong IndexedDB — thứ tự gửi. Chưa có khi mới tạo. */
  seq: z.number().int().optional(),
  /** UUID client tạo: khóa idempotency, chống gửi trùng. */
  id: z.string().min(1),
  entity: SyncEntitySchema,
  op: MutationOpSchema,
  recordId: z.string().min(1),
  /** Dữ liệu ở dạng domain (camelCase): insert = bản ghi đầy đủ, update = các trường thay đổi, delete = {}. */
  payload: z.record(z.string(), z.unknown()),
  /**
   * `updated_at` của server lúc client đọc bản ghi lần cuối (chỉ dùng cho ghi chú).
   * So bằng mốc thời gian CỦA SERVER nên đồng hồ máy lệch giờ cũng không phát hiện sai.
   */
  baseUpdatedAt: z.string().nullable(),
  clientUpdatedAt: z.string(),
  retryCount: z.number().int().nonnegative(),
  /** Thời điểm (ms) được phép thử lại — chờ theo exponential backoff. */
  nextAttemptAt: z.number(),
  /** failed = lỗi không thử lại được (dữ liệu sai, RLS chặn) -> chờ người dùng xử lý. */
  status: z.enum(['pending', 'failed']),
  lastError: z.string().nullable(),
})
export type QueuedMutation = z.infer<typeof QueuedMutationSchema>

export function newMutation(
  input: Pick<QueuedMutation, 'entity' | 'op' | 'recordId' | 'payload'> & { baseUpdatedAt?: string | null },
  now: Date,
  id: string = crypto.randomUUID(),
): QueuedMutation {
  return {
    id,
    entity: input.entity,
    op: input.op,
    recordId: input.recordId,
    payload: input.payload,
    baseUpdatedAt: input.baseUpdatedAt ?? null,
    clientUpdatedAt: now.toISOString(),
    retryCount: 0,
    nextAttemptAt: now.getTime(),
    status: 'pending',
    lastError: null,
  }
}

export type CoalesceResult =
  | { kind: 'append' }
  /** Thay mutation đang chờ bằng bản đã gộp (giữ nguyên seq -> giữ thứ tự). */
  | { kind: 'replace'; merged: QueuedMutation }
  /** Tạo rồi xóa khi chưa gửi: bỏ cả hai, server không cần biết. */
  | { kind: 'drop-both' }

/**
 * Gộp mutation mới vào mutation đang chờ của CÙNG bản ghi (nếu có, và không đang được gửi).
 * - insert + update  -> insert (đã gộp trường)
 * - update + update  -> update, GIỮ `baseUpdatedAt` của lần đầu (mốc client thấy trước khi sửa offline)
 * - insert + delete  -> bỏ cả hai
 * - update + delete  -> delete
 */
export function coalesce(pending: QueuedMutation | undefined, incoming: QueuedMutation): CoalesceResult {
  if (!pending || pending.status !== 'pending' || pending.entity !== incoming.entity || pending.recordId !== incoming.recordId) {
    return { kind: 'append' }
  }
  if (incoming.op === 'update' && (pending.op === 'insert' || pending.op === 'update')) {
    return {
      kind: 'replace',
      merged: { ...pending, payload: { ...pending.payload, ...incoming.payload }, clientUpdatedAt: incoming.clientUpdatedAt },
    }
  }
  if (incoming.op === 'delete' && pending.op === 'insert') return { kind: 'drop-both' }
  if (incoming.op === 'delete' && pending.op === 'update') {
    return { kind: 'replace', merged: { ...incoming, seq: pending.seq } }
  }
  return { kind: 'append' }
}

export const BACKOFF_BASE_MS = 2_000
export const BACKOFF_MAX_MS = 60_000

/** 2s -> 4s -> 8s -> ... tối đa 60s. `jitter` ∈ [0,1) rải lần thử để nhiều tab không dồn cùng lúc. */
export function backoffDelay(retryCount: number, jitter = 0): number {
  const base = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, retryCount))
  return Math.round(base * (1 + 0.2 * jitter))
}
