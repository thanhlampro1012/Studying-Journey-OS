/**
 * Bài tập thuật toán qua hàng đợi offline + bộ nhớ đệm đọc bền (Dexie ReadStore).
 * Thêm / sửa / xóa bài và cả nhập hàng loạt đều hoạt động khi ngoại tuyến, gửi FIFO khi có mạng lại.
 */
import { z } from 'zod'
import { mergeSyncFields, syncKey } from '@/lib/algo/mergeSync'
import type { AlgoProblemRepository } from '@/repositories/IRepository'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { AlgoProblemPatchSchema, AlgoProblemSchema, NewAlgoProblemSchema, type AlgoProblem } from '@/types/domain'
import { mergeDefined, overlayPending } from '../lib/overlay'
import { ReadCache, byTimeDesc, definedOnly, persistIn, type ReadStore, type SyncQueue } from './readCache'

const algoFromInsert = (payload: Record<string, unknown>): AlgoProblem | null => {
  const parsed = AlgoProblemSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}

const applyAlgoPatch = (row: AlgoProblem, payload: Record<string, unknown>): AlgoProblem => {
  const parsed = AlgoProblemPatchSchema.safeParse(payload)
  return parsed.success ? mergeDefined(row, parsed.data) : row
}

export function createOfflineAlgo(inner: AlgoProblemRepository, queue: SyncQueue, store?: ReadStore): AlgoProblemRepository {
  const known = new Map<string, AlgoProblem>()
  const lists = new ReadCache(persistIn(store, 'algo:list', z.array(AlgoProblemSchema)))

  const overlay = async (rows: AlgoProblem[]) => {
    const pending = await queue.pendingMutations()
    const merged = overlayPending(rows, pending, 'algo_problems', algoFromInsert, applyAlgoPatch)
    for (const p of merged) known.set(p.id, p)
    return merged.sort((a, b) => byTimeDesc(a.createdAt, b.createdAt))
  }

  return {
    async list() {
      const pending = await queue.pendingMutations()
      const rows = await lists.read('all', () => inner.list()).catch((error: unknown) => {
        if (!isRetryableError(error) || !pending.some((m) => m.entity === 'algo_problems' && m.op === 'insert' && m.status === 'pending')) {
          throw error
        }
        return []
      })
      return overlay(rows)
    },

    async create(input) {
      const problem = AlgoProblemSchema.parse({
        ...NewAlgoProblemSchema.parse(input),
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      })
      await queue.enqueue({ entity: 'algo_problems', op: 'insert', recordId: problem.id, payload: { ...problem } })
      known.set(problem.id, problem)
      return problem
    },

    async update(id, patch) {
      const changes = definedOnly(AlgoProblemPatchSchema.parse(patch))
      let current = known.get(id)
      if (!current) {
        const cached = await lists.cached('all')
        if (cached) {
          await overlay(cached)
          current = known.get(id)
        }
      }
      if (!current) return inner.update(id, changes)
      await queue.enqueue({ entity: 'algo_problems', op: 'update', recordId: id, payload: changes })
      const next = applyAlgoPatch(current, changes)
      known.set(id, next)
      return next
    },

    async remove(id) {
      await queue.enqueue({ entity: 'algo_problems', op: 'delete', recordId: id, payload: {} })
      known.delete(id)
    },

    async upsertMany(inputs, codeforces) {
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new TypeError('Đang ngoại tuyến')
        const result = await inner.upsertMany(inputs, codeforces)
        const fresh = await inner.list().catch(() => null)
        if (fresh) {
          lists.remember('all', fresh)
          for (const p of fresh) known.set(p.id, p)
        }
        return result
      } catch (error) {
        if (!isRetryableError(error)) throw error
        const cached = (await lists.cached('all')) ?? [...known.values()]
        const mergedExisting = await overlay(cached)
        const existingByKey = new Map(mergedExisting.map((p) => [syncKey(p), p]))
        let added = 0
        let updated = 0
        for (const raw of inputs) {
          const parsed = NewAlgoProblemSchema.parse(raw)
          const found = parsed.externalId ? existingByKey.get(syncKey(parsed)) : undefined
          if (found) {
            const changes = definedOnly(mergeSyncFields(found, parsed))
            await queue.enqueue({ entity: 'algo_problems', op: 'update', recordId: found.id, payload: changes })
            const next = applyAlgoPatch(found, changes)
            known.set(found.id, next)
            existingByKey.set(syncKey(next), next)
            updated++
          } else {
            const created = AlgoProblemSchema.parse({ ...parsed, id: crypto.randomUUID(), createdAt: new Date().toISOString() })
            await queue.enqueue({ entity: 'algo_problems', op: 'insert', recordId: created.id, payload: { ...created } })
            known.set(created.id, created)
            existingByKey.set(syncKey(created), created)
            added++
          }
        }
        return { added, updated }
      }
    },
  }
}
