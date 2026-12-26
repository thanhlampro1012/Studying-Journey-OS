/**
 * Thời khóa biểu tuần qua hàng đợi offline + bộ nhớ đệm đọc bền (Dexie ReadStore).
 * Thêm / sửa / xóa tiết học và nhập lịch `.ics` đều hoạt động khi ngoại tuyến.
 */
import { z } from 'zod'
import type { TimetableRepository } from '@/repositories/IRepository'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { TimetableSlotSchema, type TimetableSlot } from '@/types/domain'
import { overlayPending } from '../lib/overlay'
import { ReadCache, persistIn, type ReadStore, type SyncQueue } from './readCache'

const parseSlot = (payload: Record<string, unknown>): TimetableSlot | null => {
  const parsed = TimetableSlotSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}

const compareSlots = (a: TimetableSlot, b: TimetableSlot) =>
  a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title, 'vi')

export function createOfflineTimetable(inner: TimetableRepository, queue: SyncQueue, store?: ReadStore): TimetableRepository {
  const cache = new ReadCache(persistIn(store, 'timetable:list', z.array(TimetableSlotSchema)))

  return {
    async list() {
      const pending = await queue.pendingMutations()
      const rows = await cache.read('all', () => inner.list()).catch((error: unknown) => {
        if (!isRetryableError(error) || !pending.some((m) => m.entity === 'timetable_slots' && m.op === 'insert' && m.status === 'pending')) {
          throw error
        }
        return []
      })
      return overlayPending(rows, pending, 'timetable_slots', parseSlot, (row, payload) => parseSlot(payload) ?? row).sort(compareSlots)
    },

    async save(input, isNew) {
      const slot = TimetableSlotSchema.parse(input)
      await queue.enqueue({ entity: 'timetable_slots', op: isNew ? 'insert' : 'update', recordId: slot.id, payload: { ...slot } })
    },

    async saveMany(inputs) {
      for (const input of inputs) {
        const slot = TimetableSlotSchema.parse(input)
        await queue.enqueue({ entity: 'timetable_slots', op: 'insert', recordId: slot.id, payload: { ...slot } })
      }
    },

    async remove(id) {
      await queue.enqueue({ entity: 'timetable_slots', op: 'delete', recordId: id, payload: {} })
    },
  }
}
