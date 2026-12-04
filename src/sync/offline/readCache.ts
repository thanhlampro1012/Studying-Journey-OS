/**
 * Bộ nhớ "lần đọc thành công gần nhất" theo khóa. Mất mạng (lỗi thử lại được) -> trả bản cũ
 * thay vì làm trang trắng; lỗi khác (RLS chặn, dữ liệu sai) vẫn ném ra như bình thường.
 * Chỉ sống trong bộ nhớ: tải lại trang lúc offline thì cần mạng để đọc lần đầu.
 */
import { isRetryableError } from '@/repositories/supabase/unwrap'
import type { QueuedMutation, SyncEntity } from '../lib/mutation'

export class ReadCache<T> {
  private readonly last = new Map<string, T>()

  async read(key: string, fetcher: () => Promise<T>): Promise<T> {
    try {
      const value = await fetcher()
      this.last.set(key, value)
      return value
    } catch (error) {
      const cached = this.last.get(key)
      if (cached !== undefined && isRetryableError(error)) return cached
      throw error
    }
  }
}

/** Phần Sync Engine mà lớp offline cần: thêm vào hàng đợi + xem hàng đợi (để chồng lên dữ liệu đọc). */
export interface SyncQueue {
  enqueue(input: {
    entity: SyncEntity
    op: QueuedMutation['op']
    recordId: string
    payload: Record<string, unknown>
    baseUpdatedAt?: string | null
  }): Promise<QueuedMutation>
  pendingMutations(): Promise<QueuedMutation[]>
}

/** Bỏ key undefined: payload lưu vào IndexedDB gọn và so sánh được. */
export function definedOnly(obj: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined))
}

export const byTimeDesc = (a: string, b: string) => Date.parse(b) - Date.parse(a)
