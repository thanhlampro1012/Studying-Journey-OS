/**
 * Bản đệm đọc bền của Cloud Mode: mỗi tài khoản một database `studyos-cache-<userId>`, tách khỏi hàng đợi
 * (`studyos-sync-<userId>`) để xóa cache khi đăng xuất mà KHÔNG mất thay đổi chưa gửi.
 * Giá trị lưu nguyên dạng domain; lúc đọc lên ReadCache tự validate bằng Zod.
 */
import Dexie, { type EntityTable } from 'dexie'
import type { ReadStore } from './offline/readCache'

interface CacheEntry {
  key: string
  value: unknown
  savedAt: string
}

class CacheDb extends Dexie {
  entries!: EntityTable<CacheEntry, 'key'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({ entries: 'key' })
  }
}

const dbName = (ownerId: string) => `studyos-cache-${ownerId}`

export function createReadStore(ownerId: string): ReadStore {
  const db = new CacheDb(dbName(ownerId))
  return {
    async get(key) {
      return (await db.entries.get(key))?.value
    },
    async set(key, value) {
      await db.entries.put({ key, value, savedAt: new Date().toISOString() })
    },
  }
}

/** Đăng xuất (máy dùng chung): không để lại dữ liệu đã đọc của tài khoản trên trình duyệt. */
export async function deleteReadStore(ownerId: string): Promise<void> {
  await Dexie.delete(dbName(ownerId))
}
