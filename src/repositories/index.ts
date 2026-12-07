/**
 * Factory chọn implementation theo chế độ dữ liệu. Đây là nơi DUY NHẤT trong app
 * biết đến cả hai implementation — phần còn lại chỉ thấy `IRepository`.
 */
import { getGuestDb, StudyOSGuestDb } from '@/lib/dexieDb'
import { peekSupabase } from '@/lib/supabaseClient'
import type { DataMode, IRepository } from './IRepository'
import { LocalGuestRepository } from './LocalGuestRepository'
import { SupabaseRepository } from './SupabaseRepository'
import { createCloudSync, type CloudSync } from '@/sync/offlineRepository'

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

export function createRepository(mode: DataMode, userId: string | null, hooks?: Parameters<typeof createCloudSync>[4]): RepositoryBundle {
  if (mode !== 'cloud') return { repository: getGuestRepository(mode), sync: null }
  // Cloud Mode chỉ tới đây sau khi đăng nhập (ModeGate) -> AuthProvider đã tải xong client
  const client = peekSupabase()
  if (!client) throw new Error('Cloud Mode chưa sẵn sàng (thiếu cấu hình Supabase hoặc chưa đăng nhập)')
  if (!userId) throw new Error('Cloud Mode cần đăng nhập')
  const inner = new SupabaseRepository(client)
  const sync = createCloudSync(client, inner, userId, () => inner.requireUserId(), hooks)
  return { repository: sync.repository, sync }
}
