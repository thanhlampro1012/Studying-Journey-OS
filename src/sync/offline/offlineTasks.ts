import type { TaskRepository } from '@/repositories/IRepository'
import { TaskSchema } from '@/types/domain'
import { overlayPending } from '../lib/overlay'
import { ReadCache, persistIn, type ReadStore, type SyncQueue } from './readCache'

export function createOfflineTasks(inner: TaskRepository, queue: SyncQueue, store?: ReadStore): TaskRepository {
  const cache = new ReadCache(persistIn(store, 'tasks', TaskSchema.array()))
  return {
    async list() {
      const rows = await cache.read('all', () => inner.list())
      return overlayPending(rows, await queue.pendingMutations(), 'study_tasks',
        (payload) => TaskSchema.parse(payload), (_, payload) => TaskSchema.parse(payload))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id))
    },
    async save(input, isNew) {
      const task = TaskSchema.parse(input)
      await queue.enqueue({ entity: 'study_tasks', recordId: task.id, op: isNew ? 'insert' : 'update', payload: task })
    },
    async remove(id) {
      await queue.enqueue({ entity: 'study_tasks', recordId: id, op: 'delete', payload: {} })
    },
  }
}
