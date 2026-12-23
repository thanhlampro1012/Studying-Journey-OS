/**
 * Môn học qua hàng đợi offline: thêm môn, sửa môn, "+1 chương", lưu trữ môn đều dùng được khi mất mạng.
 *
 * - Tạo môn: id do CLIENT sinh (UUID) -> ghi chú / phiên tập trung tạo ngay sau đó (cũng nằm trong hàng đợi)
 *   tham chiếu được môn này. Hàng đợi gửi theo thứ tự FIFO nên môn luôn lên server TRƯỚC các bản ghi trỏ tới nó
 *   (khóa ngoại `subject_id` không bao giờ bị vi phạm).
 * - Sửa môn: last-write-wins theo từng trường (tên, màu, số chương...). Xung đột hiếm và dễ sửa tay,
 *   không cần "(Conflict Copy)" như nội dung ghi chú.
 */
import { compareByExamDate, compareByName, type SubjectRepository } from '@/repositories/IRepository'
import { NewSubjectSchema, SubjectPatchSchema, SubjectSchema, type Subject } from '@/types/domain'
import { mergeDefined, overlayPending } from '../lib/overlay'
import { z } from 'zod'
import { ReadCache, definedOnly, persistIn, type ReadStore, type SyncQueue } from './readCache'

const fromInsert = (payload: Record<string, unknown>): Subject | null => {
  const parsed = SubjectSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}

const applyPatch = (row: Subject, payload: Record<string, unknown>): Subject => {
  const p = SubjectPatchSchema.safeParse(payload)
  return p.success ? mergeDefined(row, p.data) : row
}

export function createOfflineSubjects(inner: SubjectRepository, queue: SyncQueue, store?: ReadStore): SubjectRepository {
  /** Môn đã đọc từ server hoặc vừa tạo offline: có bản này mới tính được kết quả sửa khi chưa có mạng. */
  const known = new Map<string, Subject>()
  const lists = new ReadCache(persistIn(store, 'subjects:list', z.array(SubjectSchema)))
  const single = new ReadCache(persistIn(store, 'subjects:one', SubjectSchema.nullable()))

  const overlay = async (rows: Subject[]) => overlayPending(rows, await queue.pendingMutations(), 'subjects', fromInsert, applyPatch)

  const shelf = (archived: boolean) => lists.read(archived ? 'archived' : 'active', () => (archived ? inner.archived() : inner.list()))

  /**
   * Cất vở hoặc lấy vở ra lúc offline chỉ là một update `isArchived` còn nằm trong hàng đợi, nên môn vừa chuyển
   * vẫn ở danh sách BÊN KIA trên server: phải lấy sang rồi mới lọc theo trạng thái sau khi chồng thay đổi.
   */
  const read = async (archived: boolean) => {
    const rows = await shelf(archived)
    const here = new Set(rows.map((s) => s.id))
    const moved = new Set(
      (await queue.pendingMutations())
        .filter((m) => m.entity === 'subjects' && m.op === 'update' && m.payload.isArchived === archived && !here.has(m.recordId))
        .map((m) => m.recordId),
    )
    const arriving = moved.size ? (await shelf(!archived).catch(() => [])).filter((s) => moved.has(s.id)) : []
    const all = [...rows, ...arriving]
    for (const s of all) known.set(s.id, s)
    return (await overlay(all)).filter((s) => s.isArchived === archived)
  }

  return {
    list: async () => (await read(false)).sort(compareByExamDate),
    archived: async () => (await read(true)).sort(compareByName),

    async getById(id) {
      // Môn tạo offline, chưa lên server: trả luôn từ hàng đợi (hỏi server lúc mất mạng sẽ lỗi, lúc có mạng thì chưa có)
      const pending = await queue.pendingMutations()
      const insert = pending.find((m) => m.entity === 'subjects' && m.op === 'insert' && m.status === 'pending' && m.recordId === id)
      if (insert) return fromInsert(insert.payload)
      const row = await single.read(id, () => inner.getById(id))
      if (row) known.set(row.id, row)
      const [merged] = await overlay(row ? [row] : [])
      return merged ?? null
    },

    async create(input) {
      const subject = SubjectSchema.parse({ ...NewSubjectSchema.parse(input), id: crypto.randomUUID(), xp: 0, isArchived: false })
      await queue.enqueue({ entity: 'subjects', op: 'insert', recordId: subject.id, payload: definedOnly(subject) })
      known.set(subject.id, subject)
      return subject
    },

    async update(id, patch) {
      const changes = definedOnly(SubjectPatchSchema.parse(patch))
      const current = known.get(id)
      if (!current) return inner.update(id, changes) // chưa từng đọc môn này -> gửi thẳng
      await queue.enqueue({ entity: 'subjects', op: 'update', recordId: id, payload: changes })
      const next = applyPatch(current, changes)
      known.set(id, next)
      return next
    },
  }
}
