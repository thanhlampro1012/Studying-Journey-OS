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

/** Server chưa có hàm (chưa chạy SQL 006) -> nhớ trong phiên, khỏi gọi lại và nhận 404 mỗi lần mở Thống kê. */
let rpcMissing = false

/** PostgREST báo không tìm thấy hàm: PGRST202 (HTTP 404). Lỗi mạng / 5xx thì vẫn thử lại lần sau. */
export function isMissingFunction(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST202'
}

export async function fetchRemoteDailyMinutes(sinceIso: string): Promise<Map<string, number> | null> {
  const client = peekSupabase()
  if (!client || rpcMissing) return null
  try {
    const { data, error } = await client.rpc('focus_minutes_by_day', { p_since: sinceIso, p_tz: browserTimeZone() })
    if (error) {
      if (isMissingFunction(error)) rpcMissing = true
      return null
    }
    const rows = RowsSchema.safeParse(data)
    return rows.success ? new Map(rows.data.map((r) => [r.day, r.minutes])) : null
  } catch {
    return null
  }
}
