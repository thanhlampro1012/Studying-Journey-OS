import type { ExamRepository } from '@/repositories/IRepository'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { ExamAttemptSchema, ExamBankSchema, type ExamAttempt } from '@/types/exam'
import { ReadCache, byTimeDesc, persistIn, type ReadStore, type SyncQueue } from './readCache'

/** Đề đã đọc có thể mở lại khi offline. Tạo, sửa và xóa đề vẫn cần server. */
export function createOfflineExams(inner: ExamRepository, queue: SyncQueue, store?: ReadStore): ExamRepository {
  const banks = new ReadCache(persistIn(store, 'exams:banks', ExamBankSchema.array()))
  const bank = new ReadCache(persistIn(store, 'exams:bank', ExamBankSchema.nullable()))
  const lists = new ReadCache(persistIn(store, 'exams:history', ExamAttemptSchema.array()))
  const results = new ReadCache(persistIn(store, 'exams:result', ExamAttemptSchema.nullable()))

  const queued = async (id?: string) => {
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
    ...inner,
    listBanks: () => banks.read('all', () => inner.listBanks()),
    async createBank(input) {
      const created = await inner.createBank(input)
      bank.remember(created.id, created)
      return created
    },
    async updateBank(id, input) {
      const updated = await inner.updateBank(id, input)
      bank.remember(id, updated)
      return updated
    },
    async removeBank(id) {
      await inner.removeBank(id)
      bank.remember(id, null)
    },
    async getBank(id) {
      try {
        return await bank.read(id, () => inner.getBank(id))
      } catch (error) {
        if (!isRetryableError(error)) throw error
        const cached = await banks.cached('all')
        if (!cached) throw error
        return cached.find((b) => b.id === id) ?? null
      }
    },
    enqueueSubmission,
    saveAttempt: (input, id = crypto.randomUUID()) => enqueueSubmission(ExamAttemptSchema.parse({ ...input, id }), []),
    async getAttempt(id) {
      const [local] = await queued(id)
      return local ?? results.read(id, () => inner.getAttempt(id))
    },
    async listAttempts(filter) {
      const local = await queued()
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
