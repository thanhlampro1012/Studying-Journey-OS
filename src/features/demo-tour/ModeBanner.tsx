import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Cloud, Compass, DatabaseBackup, FlaskConical, LogOut, RotateCcw } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
import { useAuth } from '@/app/session/AuthProvider'
import { useSessionStore } from '@/app/session/sessionStore'
import { isCloudConfigured } from '@/lib/env'
import { getGuestRepository } from '@/repositories'
import { BackupDialog } from './BackupDialog'
import { useTourStore } from './tourStore'

const buttonClass =
  'flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50'

export function ModeBanner() {
  const repo = useRepository()
  return repo.mode === 'guest' ? <GuestBanner /> : <CloudBanner />
}

function GuestBanner() {
  const queryClient = useQueryClient()
  const setMode = useSessionStore((s) => s.setMode)
  const [resetting, setResetting] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const restartTour = useTourStore((s) => s.restart)

  const resetDemo = async () => {
    setResetting(true)
    try {
      await getGuestRepository().reset()
      await queryClient.invalidateQueries({ queryKey: ['guest'] })
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-card px-4 py-1.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5 rounded border border-border bg-secondary px-1.5 py-0.5 font-medium text-foreground">
        <FlaskConical className="size-3.5" aria-hidden />
        Demo Mode
      </span>
      <span>Dữ liệu mẫu, lưu trên trình duyệt này và dùng được khi không có mạng.</span>
      <div className="ml-auto flex gap-1">
        <button type="button" className={buttonClass} onClick={restartTour}>
          <Compass className="size-3.5" aria-hidden />
          Tour 30 giây
        </button>
        <button type="button" className={buttonClass} onClick={() => setBackupOpen(true)}>
          <DatabaseBackup className="size-3.5" aria-hidden />
          Sao lưu
        </button>
        <button type="button" className={buttonClass} onClick={() => void resetDemo()} disabled={resetting}>
          <RotateCcw className="size-3.5" aria-hidden />
          {resetting ? 'Đang đặt lại…' : 'Đặt lại demo'}
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => setMode(null)}
          disabled={!isCloudConfigured}
          title={isCloudConfigured ? undefined : 'Chưa cấu hình Supabase'}
        >
          <Cloud className="size-3.5" aria-hidden />
          Chuyển Cloud Mode
        </button>
      </div>
      {backupOpen && <BackupDialog onClose={() => setBackupOpen(false)} />}
    </div>
  )
}

function CloudBanner() {
  const { email, signOut } = useAuth()
  const setMode = useSessionStore((s) => s.setMode)

  const leaveCloud = async () => {
    await signOut()
    setMode(null)
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-card px-4 py-1.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5 rounded border border-border bg-secondary px-1.5 py-0.5 font-medium text-foreground">
        <Cloud className="size-3.5" aria-hidden />
        Cloud Mode
      </span>
      {email && <span>{email}</span>}
      <div className="ml-auto flex gap-1">
        <button type="button" className={buttonClass} onClick={() => setMode('guest')}>
          <FlaskConical className="size-3.5" aria-hidden />
          Xem Demo
        </button>
        <button type="button" className={buttonClass} onClick={() => void leaveCloud()}>
          <LogOut className="size-3.5" aria-hidden />
          Đăng xuất
        </button>
      </div>
    </div>
  )
}
