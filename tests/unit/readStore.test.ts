import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { ReadCache, persistIn } from '@/sync/offline/readCache'
import { createReadStore, deleteReadStore } from '@/sync/readStore'

let counter = 0
const offline = () => Promise.reject(new RemoteError('TypeError: Failed to fetch', 0, ''))
const Rows = z.array(z.object({ id: z.string() }))
/** Đợi lần ghi đĩa "không chờ" của ReadCache xong. */
const flushWrites = () => new Promise((r) => setTimeout(r, 30))

describe('ReadCache + ReadStore (IndexedDB)', () => {
  it('tải lại trang lúc offline (cache RAM mới tinh) vẫn đọc được lần đọc online gần nhất', async () => {
    const owner = `u-${++counter}`
    const before = new ReadCache(persistIn(createReadStore(owner), 'notes:list', Rows))
    await before.read('all', async () => [{ id: 'n1' }])
    await flushWrites()

    const afterReload = new ReadCache(persistIn(createReadStore(owner), 'notes:list', Rows))
    expect(await afterReload.read('all', offline)).toEqual([{ id: 'n1' }])
  })

  it('dữ liệu trên đĩa sai schema (phiên bản cũ / sửa tay) -> coi như không có, ném lỗi mạng gốc', async () => {
    const owner = `u-${++counter}`
    const store = createReadStore(owner)
    await store.set('notes:list:all', [{ wrong: true }])
    const cache = new ReadCache(persistIn(store, 'notes:list', Rows))
    await expect(cache.read('all', offline)).rejects.toBeInstanceOf(RemoteError)
  })

  it('lỗi KHÔNG phải mạng (RLS chặn) thì không dùng bản đệm', async () => {
    const owner = `u-${++counter}`
    const cache = new ReadCache(persistIn(createReadStore(owner), 'x', Rows))
    await cache.read('k', async () => [{ id: 'a' }])
    await expect(cache.read('k', () => Promise.reject(new RemoteError('permission denied', 403, '42501')))).rejects.toThrow('permission denied')
  })

  it('mỗi tài khoản một kho; đăng xuất xóa sạch kho của tài khoản đó', async () => {
    const a = `u-${++counter}`
    const b = `u-${++counter}`
    await createReadStore(a).set('k', 1)
    expect(await createReadStore(b).get('k')).toBeUndefined()

    await deleteReadStore(a)
    expect(await createReadStore(a).get('k')).toBeUndefined()
  })
})
