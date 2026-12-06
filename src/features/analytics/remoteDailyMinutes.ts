/**
 * Gọi RPC `focus_minutes_by_day` (database/006) ở Cloud Mode. Trả `null` khi không dùng được
 * (chưa chạy SQL 006 -> 404, mất mạng, múi giờ lạ...) để trang Thống kê quay về tính ở client.
 */
import { z } from 'zod'
import { peekSupabase } from '@/lib/supabaseClient'

const RowsSchema = z.array(z.object({ day: z.iso.date(), minutes: z.number().int().nonnegative() }))

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh'
  } catch {
    return 'Asia/Ho_Chi_Minh'
  }
}

export async function fetchRemoteDailyMinutes(sinceIso: string): Promise<Map<string, number> | null> {
  const client = peekSupabase()
  if (!client) return null
  try {
    const { data, error } = await client.rpc('focus_minutes_by_day', { p_since: sinceIso, p_tz: browserTimeZone() })
    if (error) return null
    const rows = RowsSchema.safeParse(data)
    return rows.success ? new Map(rows.data.map((r) => [r.day, r.minutes])) : null
  } catch {
    return null
  }
}
