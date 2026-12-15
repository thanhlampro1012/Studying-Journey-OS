/**
 * Bộ nhớ "lần đọc thành công gần nhất" theo khóa. Mất mạng (lỗi thử lại được) -> trả bản cũ
 * thay vì làm trang trắng; lỗi khác (RLS chặn, dữ liệu sai) vẫn ném ra như bình thường.
 *
 * Hai tầng: RAM (nhanh) và — nếu có `persist` — IndexedDB, để TẢI LẠI TRANG lúc offline vẫn thấy dữ liệu cũ.
 * Bản trên ổ đĩa có thể cũ phiên bản / bị sửa tay -> đọc lên phải qua Zod; sai thì coi như không có.
 */
import type { z } from 'zod'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import type { QueuedMutation, SyncEntity } from '../lib/mutation'
import type { SyncEngine } from '../syncEngine'

/** Kho key-value bền (IndexedDB). Lỗi ghi không được làm hỏng lần đọc. */
export interface ReadStore {
  get(key: string): Promise<unknown>
  set(key: string, value: unknown): Promise<void>
}

export interface Persist<T> {
  store: ReadStore
  namespace: string
  schema: z.ZodType<T>
}

/** Tiện tạo `Persist` khi store có thể không có (Guest / test). */
export function persistIn<T>(store: ReadStore | undefined, namespace: string, schema: z.ZodType<T>): Persist<T> | undefined {
  return store ? { store, namespace, schema } : undefined
}

export class ReadCache<T> {
  private readonly last = new Map<string, T>()

  constructor(private readonly persist?: Persist<T>) {}

  remember(key: string, value: T): void {
    this.last.set(key, value)
    this.persist?.store.set(this.diskKey(key), value).catch(() => undefined)
  }

  async cached(key: string): Promise<T | undefined> {
    const value = this.last.get(key)
    if (value !== undefined) return value
    const fromDisk = await this.readDisk(key)
    if (fromDisk !== undefined) this.last.set(key, fromDisk)
    return fromDisk
  }

  async read(key: string, fetcher: () => Promise<T>): Promise<T> {
    try {
      // Khi trình duyệt đã báo mất mạng, không chờ các lần thử lại của HTTP client.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new TypeError('Đang ngoại tuyến')
      const value = await fetcher()
      this.remember(key, value)
      return value
    } catch (error) {
      if (!isRetryableError(error)) throw error
      const cached = await this.cached(key)
      if (cached === undefined) throw error
      return cached
    }
  }

  private diskKey(key: string) {
    return `${this.persist?.namespace ?? ''}:${key}`
  }

  private async readDisk(key: string): Promise<T | undefined> {
    if (!this.persist) return undefined
    try {
      const parsed = this.persist.schema.safeParse(await this.persist.store.get(this.diskKey(key)))
      return parsed.success ? parsed.data : undefined
    } catch {
      return undefined
    }
  }
}

/** Phần Sync Engine mà lớp offline cần: thêm vào hàng đợi + xem hàng đợi (để chồng lên dữ liệu đọc). */
export interface SyncQueue {
  enqueueSubmission: SyncEngine['enqueueSubmission']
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
