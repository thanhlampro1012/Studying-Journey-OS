/** Kho lỗi sai trên IndexedDB (Guest Mode). */
import type { StudyOSGuestDb } from '@/lib/dexieDb'
import { MistakePatchSchema, MistakeSchema, NewMistakeSchema, type Mistake } from '@/types/domain'
import { EntityNotFoundError, type MistakeRepository } from '../IRepository'

interface Deps {
  db: StudyOSGuestDb
  ready: () => Promise<void>
  generateId: () => string
  now: () => Date
}

const byCreatedDesc = (a: Mistake, b: Mistake) => b.createdAt.localeCompare(a.createdAt)

export function createGuestMistakes({ db, ready, generateId, now }: Deps): MistakeRepository {
  return {
    async list(filter) {
      await ready()
      const rows = filter?.subjectId
        ? await db.mistakes.where('subjectId').equals(filter.subjectId).toArray()
        : await db.mistakes.toArray()
      return rows.sort(byCreatedDesc)
    },

    async create(input, id) {
      await ready()
      const mistake = MistakeSchema.parse({
        ...NewMistakeSchema.parse(input),
        id: id ?? generateId(),
        mastered: false,
        createdAt: now().toISOString(),
      })
      return db.transaction('rw', db.mistakes, async () => {
        const existing = id ? await db.mistakes.get(id) : null
        if (existing) return existing
        await db.mistakes.add(mistake)
        return mistake
      })
    },

    async update(id, patch) {
      await ready()
      const changes = MistakePatchSchema.parse(patch)
      return db.transaction('rw', db.mistakes, async () => {
        const existing = await db.mistakes.get(id)
        if (!existing) throw new EntityNotFoundError('Mistake', id)
        const updated = MistakeSchema.parse({ ...existing, ...changes })
        await db.mistakes.put(updated)
        return updated
      })
    },

    async remove(id) {
      await ready()
      await db.mistakes.delete(id)
    },
  }
}
