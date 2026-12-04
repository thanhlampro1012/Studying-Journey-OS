/**
 * Factory chọn implementation theo chế độ dữ liệu. Đây là nơi DUY NHẤT trong app
 * biết đến cả hai implementation — phần còn lại chỉ thấy `IRepository`.
 */
import { getGuestDb } from '@/lib/dexieDb'
import { peekSupabase } from '@/lib/supabaseClient'
import type { DataMode, IRepository } from './IRepository'
import { LocalGuestRepository } from './LocalGuestRepository'
import { SupabaseRepository } from './SupabaseRepository'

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

export function getGuestRepository(): LocalGuestRepository {
  guestRepo ??= new LocalGuestRepository({ db: getGuestDb(), loadSeed: loadBundledSeed })
  return guestRepo
}

export function createRepository(mode: DataMode): IRepository {
  if (mode === 'guest') return getGuestRepository()
  // Cloud Mode chỉ tới đây sau khi đăng nhập (ModeGate) -> AuthProvider đã tải xong client
  const client = peekSupabase()
  if (!client) throw new Error('Cloud Mode chưa sẵn sàng (thiếu cấu hình Supabase hoặc chưa đăng nhập)')
  return new SupabaseRepository(client)
}
