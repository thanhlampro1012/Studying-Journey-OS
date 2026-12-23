/**
 * Auth Context cho Cloud Mode (Supabase Auth + Google OAuth).
 * Guest Mode không cần đăng nhập nên provider này không gọi gì tới Supabase khi chưa cấu hình.
 *
 * Lưu ý bảo mật: đây chỉ là phiên đăng nhập Supabase (JWT ngắn hạn do supabase-js quản lý).
 * Refresh Token của Google Drive KHÔNG đi qua đây — Chặng 2 sẽ đổi code lấy token ở Edge Function.
 */
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { isCloudConfigured } from '@/lib/env'
import { loadSupabase } from '@/lib/supabaseClient'

type AuthStatus = 'loading' | 'signed-in' | 'signed-out' | 'unavailable'

interface AuthContextValue {
  status: AuthStatus
  email: string | null
  /** Dùng để tách hàng đợi offline theo tài khoản (không gửi đi đâu cả). */
  userId: string | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<AuthStatus>(isCloudConfigured ? 'loading' : 'unavailable')

  // Tải supabase-js (chunk riêng) chỉ khi đã cấu hình Cloud
  useEffect(() => {
    if (!isCloudConfigured) return
    let active = true
    loadSupabase()
      .then((client) => active && setSupabase(client))
      .catch(() => active && setStatus('unavailable')) // mất mạng lúc tải chunk: Guest Mode vẫn dùng được
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setStatus(data.session ? 'signed-in' : 'signed-out')
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setStatus(next ? 'signed-in' : 'signed-out')
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [supabase])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      email: session?.user.email ?? null,
      userId: session?.user.id ?? null,
      signInWithGoogle: async () => {
        const client = supabase ?? (await loadSupabase()) // bấm đăng nhập khi chunk chưa tải xong -> chờ
        if (!client) throw new Error('Bản này chưa nối tài khoản, chỉ dùng được trên máy')
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
        })
        if (error) throw error
      },
      signOut: async () => {
        if (!supabase) return
        const ownerId = session?.user.id
        const { error } = await supabase.auth.signOut()
        if (error) throw error
        // Máy dùng chung: xóa bản đệm đọc của tài khoản (hàng đợi thay đổi chưa gửi thì GIỮ, để lần sau gửi tiếp)
        if (ownerId) await import('@/sync/readStore').then((m) => m.deleteReadStore(ownerId)).catch(() => undefined)
      },
    }),
    [status, session, supabase],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>')
  return ctx
}
