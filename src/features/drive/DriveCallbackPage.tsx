/**
 * Google trả người dùng về đây sau màn hình đồng ý: `/drive-callback?code=...&state=...`.
 * Kiểm tra `state`, gửi `code` cho Edge Function đổi token (Refresh Token ở lại server), rồi về Reader.
 */
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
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

export default function DriveCallbackPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { userId } = useAuth()
  const [message, setMessage] = useState('Đang kết nối Google Drive…')
  const [failed, setFailed] = useState(false)
  const started = useRef(false) // StrictMode chạy effect 2 lần: code chỉ dùng được MỘT lần

  useEffect(() => {
    if (started.current) return
    started.current = true
    const result = readCallback(window.location.search, readStoredState(), Date.now())
    sessionStorage.removeItem(STATE_KEY) // state dùng một lần
    // Xóa code khỏi thanh địa chỉ (không để lại trong lịch sử trình duyệt)
    window.history.replaceState(null, '', window.location.pathname)
    const client = peekSupabase()
    if (!result.ok || !client || !userId) {
      setFailed(true)
      setMessage(result.ok ? 'Cần đăng nhập Cloud Mode trước khi kết nối Google Drive.' : result.reason)
      return
    }
    driveApi
      .exchange(client, userId, result.code, driveRedirect())
      .then(async (s) => {
        await queryClient.invalidateQueries({ queryKey: ['cloud', 'drive'] })
        setMessage(`Đã kết nối. Tìm thấy ${s.added} file PDF.`)
        void navigate('/reader?drive=1', { replace: true })
      })
      .catch((e: unknown) => {
        setFailed(true)
        setMessage(e instanceof DriveError ? e.message : 'Không kết nối được Google Drive.')
      })
  }, [navigate, queryClient, userId])

  return (
    <div className="mx-auto max-w-md p-8 text-center">
      <p role={failed ? 'alert' : 'status'} className={failed ? 'text-destructive' : 'text-muted-foreground'}>
        {message}
      </p>
      {failed && (
        <Link to="/reader" className="pressable mt-4 inline-block rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary">
          Về Split Reader
        </Link>
      )}
    </div>
  )
}
