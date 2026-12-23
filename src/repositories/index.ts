/**
 * Factory chọn implementation theo chế độ dữ liệu. Đây là nơi DUY NHẤT trong app
 * biết đến cả hai implementation — phần còn lại chỉ thấy `IRepository`.
 */
import { getGuestDb, StudyOSGuestDb } from '@/lib/dexieDb'
import { peekSupabase } from '@/lib/supabaseClient'
import type { DataMode, IRepository } from './IRepository'
import { LocalGuestRepository } from './LocalGuestRepository'
import type { CloudSync, createCloudSync } from '@/sync/offlineRepository'

type CloudSyncHooks = Parameters<typeof createCloudSync>[4]

type CloudModule = typeof import('./cloud')
let cloudModule: Promise<CloudModule> | null = null

/**
 * Tải chunk Cloud Mode một lần (promise dùng chung, ổn định để truyền cho `use()` của React).
 * Lỗi tải (mạng chập chờn) không bị nhớ mãi: lần sau gọi lại sẽ thử lại.
 */
export function loadCloudRepository(): Promise<CloudModule> {
  cloudModule ??= import('./cloud').catch((e: unknown) => {
    cloudModule = null
    throw e
  })
  return cloudModule
}

export type { DataMode, IRepository } from './IRepository'
export { LocalGuestRepository } from './LocalGuestRepository'

/** Tách seed ra chunk riêng (dynamic import): người dùng Cloud Mode không phải tải dữ liệu demo. */
async function loadBundledSeed() {
  const [seed, deck, { buildDemoSeed }] = await Promise.all([
    import('@contracts/demo_seed_data.json'),
    import('@contracts/sample_deck_networks.json'),
    import('./guest/demoSeed'),
  ])
  return buildDemoSeed(seed.default, deck.default)
}

let guestRepo: LocalGuestRepository | null = null

let personalRepo: LocalGuestRepository | null = null

export function getGuestRepository(mode: 'guest' | 'personal' = 'guest'): LocalGuestRepository {
  if (mode === 'personal') {
    personalRepo ??= new LocalGuestRepository({ mode, db: new StudyOSGuestDb('studyos-personal'), loadSeed: loadBundledSeed })
    return personalRepo
  }
  guestRepo ??= new LocalGuestRepository({ db: getGuestDb(), loadSeed: loadBundledSeed })
  return guestRepo
}

export interface RepositoryBundle {
  repository: IRepository
  /** Chỉ Cloud Mode: hàng đợi offline + Sync Engine (RepositoryProvider khởi động / dừng). */
  sync: CloudSync | null
}

/**
 * `cloud` = module từ `loadCloudRepository()`; bắt buộc khi mode là 'cloud'
 * (RepositoryProvider chờ nó bằng `use()` trước khi gọi).
 */
export function createRepository(mode: DataMode, userId: string | null, hooks?: CloudSyncHooks, cloud?: CloudModule | null): RepositoryBundle {
  if (mode !== 'cloud') return { repository: getGuestRepository(mode), sync: null }
  // Cloud Mode chỉ tới đây sau khi đăng nhập (ModeGate) -> AuthProvider đã tải xong client
  const client = peekSupabase()
  if (!client) throw new Error('Cloud Mode chưa sẵn sàng (thiếu cấu hình Supabase hoặc chưa đăng nhập)')
  if (!userId) throw new Error('Cloud Mode cần đăng nhập')
  if (!cloud) throw new Error('Chưa tải xong phần Cloud Mode')
  return cloud.createCloudBundle(client, userId, hooks)
}
