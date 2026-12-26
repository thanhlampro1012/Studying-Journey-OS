/** Ngân hàng đề + lượt thi trên IndexedDB (Guest Mode). Câu hỏi nằm luôn trong bản ghi đề. */
import type { StudyOSGuestDb } from '@/lib/dexieDb'
import { ExamAttemptSchema, ExamBankSchema, NewExamAttemptSchema, NewExamBankSchema, type ExamAttempt, type ExamBank } from '@/types/exam'
import type { ExamRepository } from '../IRepository'

interface Deps {
  db: StudyOSGuestDb
  ready: () => Promise<void>
  generateId: () => string
  now: () => Date
}

const byCreatedDesc = (a: ExamBank, b: ExamBank) => b.createdAt.localeCompare(a.createdAt)

export function createGuestExams({ db, ready, generateId, now }: Deps): ExamRepository {
  return {
    async listBanks() {
      await ready()
      return (await db.examBanks.toArray()).sort(byCreatedDesc)
    },

    async getBank(id) {
      await ready()
      return (await db.examBanks.get(id)) ?? null
    },

    async createBank(input, bankId) {
      await ready()
      const id = bankId ?? generateId()
      const bank = ExamBankSchema.parse({ ...NewExamBankSchema.parse(input), id, createdAt: now().toISOString() })
      return db.transaction('rw', db.examBanks, async () => {
        const existing = await db.examBanks.get(id)
        if (existing) return existing
        await db.examBanks.add(bank)
        return bank
      })
    },

    async updateBank(id, input) {
      await ready()
      return db.transaction('rw', db.examBanks, async () => {
        const bank = await db.examBanks.get(id)
        if (!bank) throw new Error('Đề đã bị xóa')
        const updated = ExamBankSchema.parse({ ...bank, ...NewExamBankSchema.parse(input) })
        await db.examBanks.put(updated)
        return updated
      })
    },
    async removeBank(id) {
      await ready()
      await db.transaction('rw', db.examBanks, db.examAttempts, async () => {
        await db.examAttempts.where('bankId').equals(id).modify({ bankId: null })
        await db.examBanks.delete(id)
      })
    },

    async saveAttempt(input, attemptId) {
      await ready()
      const attempt = ExamAttemptSchema.parse({ ...NewExamAttemptSchema.parse(input), id: attemptId ?? generateId() })
      return db.transaction('rw', db.examAttempts, async () => {
        const existing = await db.examAttempts.get(attempt.id)
        if (existing) return existing
        await db.examAttempts.add(attempt)
        return attempt
      })
    },

    async getAttempt(id) {
      await ready()
      return (await db.examAttempts.get(id)) ?? null
    },

    async listAttempts(filter) {
      await ready()
      let rows: ExamAttempt[] = await db.examAttempts.orderBy('completedAt').reverse().toArray()
      if (filter?.bankId) rows = rows.filter((a) => a.bankId === filter.bankId)
      if (filter?.subjectId) rows = rows.filter((a) => a.subjectId === filter.subjectId)
      return filter?.limit === undefined ? rows : rows.slice(0, filter.limit)
    },
  }
}
