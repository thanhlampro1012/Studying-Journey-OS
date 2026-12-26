import type { ExamRepository } from '@/repositories/IRepository'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { ExamAttemptSchema, ExamBankSchema, NewExamBankSchema, type ExamAttempt, type ExamBank } from '@/types/exam'
import { overlayPending } from '../lib/overlay'
import { ReadCache, byTimeDesc, persistIn, type ReadStore, type SyncQueue } from './readCache'

const bankFromPayload = (payload: Record<string, unknown>): ExamBank | null => {
  const parsed = ExamBankSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}

/**
 * Đề thi + lượt thi qua bộ nhớ đệm đọc bền (Dexie ReadStore) + hàng đợi offline.
 * Tạo / sửa / xóa đề và nộp bài đều chạy được khi ngoại tuyến; SyncEngine đẩy FIFO theo đúng thứ tự
 * (exam_banks -> exam_attempts -> mistake_vault) để khóa ngoại luôn hợp lệ.
 */
export function createOfflineExams(inner: ExamRepository, queue: SyncQueue, store?: ReadStore): ExamRepository {
  const knownBanks = new Map<string, ExamBank>()
  const banks = new ReadCache(persistIn(store, 'exams:banks', ExamBankSchema.array()))
  const bank = new ReadCache(persistIn(store, 'exams:bank', ExamBankSchema.nullable()))
  const lists = new ReadCache(persistIn(store, 'exams:history', ExamAttemptSchema.array()))
  const results = new ReadCache(persistIn(store, 'exams:result', ExamAttemptSchema.nullable()))

  const overlayBanks = async (rows: ExamBank[]) => {
    const pending = await queue.pendingMutations()
    const merged = overlayPending(rows, pending, 'exam_banks', bankFromPayload, (row, payload) => bankFromPayload(payload) ?? row)
    for (const b of merged) knownBanks.set(b.id, b)
    return merged.sort((a, b) => byTimeDesc(a.createdAt, b.createdAt))
  }

  const queuedAttempts = async (id?: string) => {
    const attempts: ExamAttempt[] = []
    for (const m of await queue.pendingMutations()) {
      // Kể cả khi Cloud từ chối, người dùng vẫn xem được bài cho đến khi chủ động bỏ.
      if (m.entity !== 'exam_attempts' || (id && m.recordId !== id)) continue
      const parsed = ExamAttemptSchema.safeParse(m.payload)
      if (parsed.success && parsed.data.id === m.recordId) attempts.push(parsed.data)
    }
    return attempts
  }

  const enqueueSubmission: NonNullable<ExamRepository['enqueueSubmission']> = async (attempt, mistakes) => {
    const saved = await queue.enqueueSubmission(attempt, mistakes)
    results.remember(saved.id, saved)
    return saved
  }

  return {
    async listBanks() {
      const pending = await queue.pendingMutations()
      const rows = await banks.read('all', () => inner.listBanks()).catch((error: unknown) => {
        if (!isRetryableError(error) || !pending.some((m) => m.entity === 'exam_banks' && m.op === 'insert' && m.status === 'pending')) {
          throw error
        }
        return []
      })
      return overlayBanks(rows)
    },

    async createBank(input, bankId) {
      const parsed = NewExamBankSchema.parse(input)
      // Sinh UUID ổn định trước khi gọi RPC create_study_exam để nếu server đã ghi xong rồi mới timeout,
      // lần replay qua hàng đợi offline (upsert onConflict id) vẫn đối chiếu đúng cùng một bộ đề, không nhân đôi.
      const stableId = bankId ?? crypto.randomUUID()
      try {
        const created = await inner.createBank(parsed, stableId)
        knownBanks.set(created.id, created)
        bank.remember(created.id, created)
        return created
      } catch (error) {
        if (!isRetryableError(error)) throw error
        const created = ExamBankSchema.parse({
          ...parsed,
          id: stableId,
          createdAt: new Date().toISOString(),
        })
        await queue.enqueue({ entity: 'exam_banks', op: 'insert', recordId: created.id, payload: { ...created } })
        knownBanks.set(created.id, created)
        bank.remember(created.id, created)
        return created
      }
    },

    async updateBank(id, input) {
      const parsed = NewExamBankSchema.parse(input)
      const existing = knownBanks.get(id) ?? (await bank.cached(id)) ?? (await banks.cached('all'))?.find((b) => b.id === id)
      const updated = ExamBankSchema.parse({
        ...parsed,
        id,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      })
      await queue.enqueue({ entity: 'exam_banks', op: 'update', recordId: id, payload: { ...updated } })
      knownBanks.set(id, updated)
      bank.remember(id, updated)
      return updated
    },

    async removeBank(id) {
      await queue.enqueue({ entity: 'exam_banks', op: 'delete', recordId: id, payload: {} })
      knownBanks.delete(id)
      bank.remember(id, null)
    },

    async getBank(id) {
      const pending = (await queue.pendingMutations()).filter((m) => m.entity === 'exam_banks' && m.status === 'pending' && m.recordId === id)
      if (pending.some((m) => m.op === 'delete')) return null
      const pendingWrite = pending.at(-1)
      if (pendingWrite && (pendingWrite.op === 'insert' || pendingWrite.op === 'update')) {
        const local = bankFromPayload(pendingWrite.payload)
        if (local) {
          knownBanks.set(local.id, local)
          return local
        }
      }
      try {
        const loaded = await bank.read(id, () => inner.getBank(id))
        if (loaded) knownBanks.set(loaded.id, loaded)
        return loaded
      } catch (error) {
        if (!isRetryableError(error)) throw error
        const cached = await banks.cached('all')
        if (!cached) throw error
        const found = cached.find((b) => b.id === id) ?? null
        if (found) knownBanks.set(found.id, found)
        return found
      }
    },

    enqueueSubmission,
    saveAttempt: (input, id = crypto.randomUUID()) => enqueueSubmission(ExamAttemptSchema.parse({ ...input, id }), []),

    async getAttempt(id) {
      const [local] = await queuedAttempts(id)
      return local ?? results.read(id, () => inner.getAttempt(id))
    },

    async listAttempts(filter) {
      const local = await queuedAttempts()
      let rows: ExamAttempt[]
      try {
        rows = await lists.read(JSON.stringify(filter ?? {}), () => inner.listAttempts(filter))
      } catch (error) {
        if (!isRetryableError(error) || !local.length) throw error
        rows = []
      }
      const merged = new Map([...local, ...rows].map((a) => [a.id, a]))
      return [...merged.values()]
        .filter((a) => (!filter?.bankId || a.bankId === filter.bankId) && (!filter?.subjectId || a.subjectId === filter.subjectId))
        .sort((a, b) => byTimeDesc(a.completedAt, b.completedAt) || a.id.localeCompare(b.id))
        .slice(0, filter?.limit)
    },
  }
}
