import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Cloud, Compass, DatabaseBackup, FlaskConical, LogOut, RotateCcw } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
import { useAuth } from '@/app/session/AuthProvider'
import { useSessionStore } from '@/app/session/sessionStore'
import { BackupDialog } from './BackupDialog'
import { useTourStore } from './tourStore'

const buttonClass =
  'flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50'

export function ModeBanner() {
  const repo = useRepository()
  return repo.mode !== 'cloud' ? <GuestBanner mode={repo.mode} /> : <CloudBanner />
}

function GuestBanner({ mode }: { mode: 'guest' | 'personal' }) {
  const setMode = useSessionStore((s) => s.setMode)
  const navigate = useNavigate()
  const [resetOpen, setResetOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const restartTour = useTourStore((s) => s.restart)

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-card px-4 py-1.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5 rounded border border-border bg-secondary px-1.5 py-0.5 font-medium text-foreground">
        <FlaskConical className="size-3.5" aria-hidden />
        {mode === 'guest' ? 'Demo Mode' : 'Sổ học cá nhân'}
      </span>
      <span>{mode === 'guest' ? 'Dữ liệu mẫu và các thay đổi của bạn lưu trong Demo.' : 'Đã chọn lưu trên thiết bị này.'}</span>
      <div className="ml-auto flex flex-wrap gap-1">
        {mode === 'guest' && <button type="button" className={buttonClass} onClick={restartTour}>
          <Compass className="size-3.5" aria-hidden />
          Tour 30 giây
        </button>}
        <button type="button" className={buttonClass} onClick={() => setBackupOpen(true)}>
          <DatabaseBackup className="size-3.5" aria-hidden />
          Sao lưu
        </button>
        {mode === 'guest' && <button type="button" className={buttonClass} onClick={() => setResetOpen(true)}>
          <RotateCcw className="size-3.5" aria-hidden />
          Đặt lại demo
        </button>}
        <button
          type="button"
          className={buttonClass}
          onClick={() => { void navigate('/'); setMode(null) }}
        >
          <Cloud className="size-3.5" aria-hidden />
          Đổi không gian học
        </button>
      </div>
      {(backupOpen || resetOpen) && <BackupDialog mode={mode} resetDemo={resetOpen} onClose={() => { setBackupOpen(false); setResetOpen(false) }} />}
    </div>
  )
}

function CloudBanner() {
  const { email, signOut } = useAuth()
  const setMode = useSessionStore((s) => s.setMode)
  const [backupOpen, setBackupOpen] = useState(false)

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
      <div className="ml-auto flex flex-wrap gap-1">
        <button type="button" className={buttonClass} onClick={() => setBackupOpen(true)}>
          <DatabaseBackup className="size-3.5" aria-hidden />
          Sao lưu / Nhập dữ liệu
        </button>
        <button type="button" className={buttonClass} onClick={() => setMode('guest')}>
          <FlaskConical className="size-3.5" aria-hidden />
          Xem Demo
        </button>
        <button type="button" className={buttonClass} onClick={() => void leaveCloud()}>
          <LogOut className="size-3.5" aria-hidden />
          Đăng xuất
        </button>
      </div>
      {backupOpen && <BackupDialog mode="cloud" resetDemo={false} onClose={() => setBackupOpen(false)} />}
    </div>
  )
}
