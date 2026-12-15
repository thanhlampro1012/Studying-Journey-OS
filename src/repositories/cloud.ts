/**
 * Phần chỉ Cloud Mode cần: SupabaseRepository + hàng đợi offline + Sync Engine.
 * Tách thành chunk riêng (dynamic import trong `loadCloudRepository`) để Guest / Sổ cá nhân
 * không phải tải ~30 kB code đồng bộ mà họ không bao giờ dùng.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { createCloudSync } from '@/sync/offlineRepository'
import { SupabaseRepository } from './SupabaseRepository'

export function createCloudBundle(client: SupabaseClient, userId: string, hooks?: Parameters<typeof createCloudSync>[4]) {
  const inner = new SupabaseRepository(client, userId)
  const sync = createCloudSync(client, inner, userId, () => inner.requireUserId(), hooks)
  return { repository: sync.repository, sync }
}
