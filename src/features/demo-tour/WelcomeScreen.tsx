import { useState } from 'react'
import { Cloud, PlayCircle } from 'lucide-react'
import { useSessionStore } from '@/app/session/sessionStore'
import { useAuth } from '@/app/session/AuthProvider'
import { isCloudConfigured } from '@/lib/env'

export function WelcomeScreen() {
  const setMode = useSessionStore((s) => s.setMode)
  const { signInWithGoogle } = useAuth()
  const [error, setError] = useState<string | null>(null)

  const startCloud = async () => {
    setError(null)
    try {
      setMode('cloud')
      await signInWithGoogle() // chuyển hướng sang Google, quay về sẽ ở Cloud Mode
    } catch (e) {
      setMode(null)
      setError(e instanceof Error ? e.message : 'Đăng nhập thất bại')
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
      <div className="w-full max-w-md text-center">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="mx-auto size-16" />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">StudyOS</h1>
        <p className="mt-2 text-muted-foreground">
          Hệ điều hành học tập cá nhân: môn học, thi thử, kho lỗi sai, thuật toán & Focus Dock.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setMode('guest')}
            className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 font-medium text-primary-foreground transition hover:opacity-90"
          >
            <PlayCircle className="size-5" aria-hidden />
            Trải nghiệm Demo — không cần đăng nhập
          </button>
          <button
            type="button"
            onClick={() => void startCloud()}
            disabled={!isCloudConfigured}
            className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-3 font-medium transition hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Cloud className="size-5" aria-hidden />
            Đăng nhập Google (Cloud Mode)
          </button>
          {!isCloudConfigured && (
            <p className="text-xs text-muted-foreground">
              Cloud Mode cần cấu hình Supabase trong <code>.env.local</code>.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
