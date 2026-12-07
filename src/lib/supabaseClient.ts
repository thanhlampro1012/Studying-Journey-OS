/**
 * Supabase client dùng chung — tải ĐỘNG (dynamic import) thư viện `@supabase/supabase-js`.
 *
 * Tại sao: supabase-js (auth + realtime + storage + postgrest) chiếm khoảng 1/3 bundle chính.
 * Demo/Guest Mode không gọi backend nên không có lý do bắt nhà tuyển dụng tải nó lúc mở trang.
 * - `.env.local` chưa cấu hình -> không bao giờ tải.
 * - Đã cấu hình -> AuthProvider gọi `loadSupabase()` khi khởi động (chunk riêng, song song với UI).
 * - Cloud Repository chỉ được tạo SAU khi đăng nhập, lúc đó client chắc chắn đã có -> dùng `peekSupabase()` (đồng bộ).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseConfig } from './env'

let client: SupabaseClient | null = null
let loading: Promise<SupabaseClient | null> | null = null

export function loadSupabase(): Promise<SupabaseClient | null> {
  if (!supabaseConfig) return Promise.resolve(null)
  const config = supabaseConfig
  loading ??= import('@supabase/supabase-js').then(({ createClient }) => {
    client = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Mã Google trả về trang Drive được xử lý riêng bởi Edge Function.
        detectSessionInUrl: window.location.pathname.replace(/\/$/, '') !== `${import.meta.env.BASE_URL}drive-callback`,
      },
    })
    return client
  })
  return loading
}

/** Client đã tải xong (hoặc null nếu chưa cấu hình / chưa tải). Không kích hoạt việc tải. */
export function peekSupabase(): SupabaseClient | null {
  return client
}
