/**
 * Hàng đợi mutation lưu trong IndexedDB (database riêng `studyos-sync`, tách khỏi dữ liệu Guest Mode
 * để không phải migrate DB cũ). Còn nguyên sau khi tắt trình duyệt / mất điện.
 *
 * Mọi thao tác ghép (đọc mutation đang chờ + gộp + ghi) chạy trong MỘT transaction: hai tab
 * cùng sửa một ghi chú không thể gộp chồng lên nhau.
 */
import Dexie, { type EntityTable } from 'dexie'
import { QueuedMutationSchema, coalesce, type QueuedMutation } from './lib/mutation'

class SyncDb extends Dexie {
  mutations!: EntityTable<QueuedMutation, 'seq'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({ mutations: '++seq, id, recordId, status' })
  }
}

/** Bỏ seq để IndexedDB tự cấp số mới. */
function omitSeq(m: QueuedMutation): QueuedMutation {
  const copy = { ...m }
  delete copy.seq
  return copy
}

export interface MutationStore {
  /** Thêm (đã gộp với mutation đang chờ của cùng bản ghi, trừ mutation đang được gửi). */
  enqueue(m: QueuedMutation, inFlightSeq: number | null): Promise<void>
  enqueueSubmission(attempt: QueuedMutation, mistakes: QueuedMutation[]): Promise<QueuedMutation>
  /** Mutation chờ gửi tiếp theo (theo thứ tự), bỏ qua mutation đã `failed`. */
  next(): Promise<QueuedMutation | undefined>
  /** Mọi mutation (chờ + lỗi), theo thứ tự. */
  all(): Promise<QueuedMutation[]>
  remove(seq: number): Promise<void>
  update(seq: number, changes: Partial<Pick<QueuedMutation, 'retryCount' | 'nextAttemptAt' | 'status' | 'lastError'>>): Promise<void>
  /**
   * Sau khi một update ghi chú được server nhận (updated_at mới), các update chờ sau của CÙNG ghi chú
   * đang mang mốc cũ phải đổi sang mốc mới — nếu không, chính thay đổi kế tiếp của mình bị coi là xung đột.
   */
  rebase(recordId: string, from: string | null, to: string): Promise<void>
  clear(): Promise<void>
}

export function createMutationStore(name = 'studyos-sync'): MutationStore {
  const db = new SyncDb(name)

  const parseAll = (rows: unknown[]) => rows.flatMap((r) => {
    const parsed = QueuedMutationSchema.safeParse(r)
    return parsed.success ? [parsed.data] : [] // bản ghi hỏng (sửa tay / phiên bản lạ) -> bỏ qua thay vì làm kẹt cả hàng đợi
  })

  return {
    async enqueueSubmission(attempt, mistakes) {
      // Giữ nguyên snapshot đầu tiên nếu hai tab nộp cùng một lượt thi.
      return db.transaction('rw', db.mutations, async () => {
        const existing = parseAll(await db.mutations.where('recordId').equals(attempt.recordId).toArray())
          .find((m) => m.entity === 'exam_attempts')
        if (existing) return existing
        await db.mutations.bulkAdd([attempt, ...mistakes].map(omitSeq))
        return attempt
      })
    },
    async enqueue(m, inFlightSeq) {
      await db.transaction('rw', db.mutations, async () => {
        const sameRecord = parseAll(await db.mutations.where('recordId').equals(m.recordId).sortBy('seq'))
        const last = sameRecord.filter((x) => x.entity === m.entity && x.seq !== inFlightSeq).at(-1)
        const result = coalesce(last, m)
        if (result.kind === 'append') {
          await db.mutations.add(omitSeq(m))
        } else if (result.kind === 'replace' && last?.seq !== undefined) {
          await db.mutations.put({ ...result.merged, seq: last.seq })
        } else if (result.kind === 'drop-both' && last?.seq !== undefined) {
          await db.mutations.delete(last.seq)
        }
      })
    },
    async next() {
      const rows = parseAll(await db.mutations.orderBy('seq').toArray())
      return rows.find((r) => r.status === 'pending')
    },
    async all() {
      return parseAll(await db.mutations.orderBy('seq').toArray())
    },
    async remove(seq) {
      await db.mutations.delete(seq)
    },
    async update(seq, changes) {
      await db.mutations.update(seq, changes)
    },
    async rebase(recordId, from, to) {
      await db.transaction('rw', db.mutations, async () => {
        for (const m of parseAll(await db.mutations.where('recordId').equals(recordId).toArray())) {
          if (m.seq !== undefined && m.entity === 'notes' && m.baseUpdatedAt === from) await db.mutations.update(m.seq, { baseUpdatedAt: to })
        }
      })
    },
    async clear() {
      await db.mutations.clear()
    },
  }
}
