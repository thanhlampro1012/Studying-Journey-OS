/**
 * Bật Realtime Pomodoro khi ở Cloud Mode và đã đăng nhập; gỡ khi đăng xuất / đổi tài khoản.
 * Không vẽ gì. Guest Mode không render component này -> không có kết nối mạng nào.
 */
import { useEffect } from 'react'
import { peekSupabase } from '@/lib/supabaseClient'
import { startFocusRealtime, supabaseFocusTransport } from './focusRealtime'

export function FocusRealtimeBridge({ userId }: { userId: string }) {
  useEffect(() => {
    const client = peekSupabase()
    if (!client) return
    return startFocusRealtime(supabaseFocusTransport(client, userId))
  }, [userId])
  return null
}
