/**
 * Google trả người dùng về đây sau màn hình đồng ý: `/drive-callback?code=...&state=...`.
 * Kiểm tra `state`, gửi `code` cho Edge Function đổi token (Refresh Token ở lại server), rồi về trang Đọc và ghi.
 */
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { button } from '@/components/paper'
import { useAuth } from '@/app/session/AuthProvider'
import { peekSupabase } from '@/lib/supabaseClient'
import { readCallback, STATE_KEY } from './lib/driveOAuth'
import { DriveError, driveApi } from './driveService'
import { driveRedirect } from './useDrive'

function readStoredState(): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(STATE_KEY) ?? 'null')
  } catch {
    return null
  }
}

const library = '/reader?drive=1'

async function finishCallback(userId: string | null) {
  // Tải lại sau khi URL đã được dọn: thư viện sẽ tự kiểm tra kết nối trên máy chủ.
  if (!window.location.search) return
  const result = readCallback(window.location.search, readStoredState(), Date.now())
  window.history.replaceState(window.history.state, '', window.location.pathname)
  if (!result.ok) throw new DriveError(result.reason, false)
  sessionStorage.removeItem(STATE_KEY)
  const client = peekSupabase()
  if (!client || !userId) throw new DriveError('Đăng nhập tài khoản StudyOS trước rồi mới kết nối được Google Drive.', false)
  await driveApi.exchange(client, result.code, driveRedirect())
}

export default function DriveCallbackPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { userId } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const exchange = useRef<Promise<void> | null>(null)

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      if (active) setError('Máy chủ phản hồi chậm. Mở thư viện để kiểm tra trạng thái kết nối.')
    }, 35_000)
    // StrictMode có thể đăng ký lại effect, trong khi code chỉ đổi được một lần.
    exchange.current ??= finishCallback(userId)
    void exchange.current.then(() => {
      // Người dùng có thể đã tự mở thư viện trong khi máy chủ lưu kết nối.
      void queryClient.invalidateQueries({ queryKey: ['cloud', 'drive'] })
      if (active) void navigate(library, { replace: true })
    }).catch((e: unknown) => {
      if (active) setError(e instanceof DriveError ? e.message : 'Không kết nối được Google Drive.')
    }).finally(() => window.clearTimeout(timer))
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [navigate, queryClient, userId])

  return (
    <div className="mx-auto max-w-md p-8">
      <p role={error ? 'alert' : 'status'} className={error ? 'text-destructive' : 'hand text-xl text-primary'}>
        {error ?? 'Đang kết nối Google Drive…'}
      </p>
      <Link to={library} replace className={`${button.plain} mt-4`}>
        Mở thư viện Google Drive
      </Link>
    </div>
  )
}
