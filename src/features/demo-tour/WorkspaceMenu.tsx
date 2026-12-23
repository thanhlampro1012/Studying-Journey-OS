/** Việc với cả cuốn sổ (sao lưu, đổi sổ, đăng xuất), nằm dưới mục lục. */
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { useRepository } from '@/app/RepositoryProvider'
import { useAuth } from '@/app/session/AuthProvider'
import { useSessionStore } from '@/app/session/sessionStore'
import { BackupDialog } from './BackupDialog'
import { useTourStore } from './tourStore'

const row = 'rounded-sm px-2 py-0.5 text-left text-sm text-cover-muted hover:bg-white/10 hover:text-cover-foreground'

export function WorkspaceMenu({ onAction }: { onAction?: () => void }) {
  const repo = useRepository()
  return repo.mode === 'cloud' ? <CloudMenu /> : <LocalMenu mode={repo.mode} onAction={onAction} />
}

function LocalMenu({ mode, onAction }: { mode: 'guest' | 'personal'; onAction?: () => void }) {
  const setMode = useSessionStore((s) => s.setMode)
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'backup' | 'reset' | null>(null)
  const restartTour = useTourStore((s) => s.restart)
  const tourClosed = useTourStore((s) => s.tour.status === 'dismissed')

  return (
    <div className="flex flex-wrap">
      {/* Tờ giấy nhớ còn dán ở góc màn hình thì không cần nút mở lại */}
      {mode === 'guest' && tourClosed && (
        <button type="button" className={row} onClick={() => { restartTour(); onAction?.() }}>
          Đi một vòng 30 giây
        </button>
      )}
      <button type="button" className={row} onClick={() => setDialog('backup')}>Sao lưu</button>
      {mode === 'guest' && <button type="button" className={row} onClick={() => setDialog('reset')}>Đặt lại sổ mẫu</button>}
      <button type="button" className={row} onClick={() => { void navigate('/'); setMode(null) }}>Đổi sổ khác</button>
      {/* Ra khỏi bìa vở để hộp thoại không thừa hưởng màu chữ của bìa */}
      {dialog && createPortal(<BackupDialog mode={mode} resetDemo={dialog === 'reset'} onClose={() => setDialog(null)} />, document.body)}
    </div>
  )
}

function CloudMenu() {
  const { email, signOut } = useAuth()
  const setMode = useSessionStore((s) => s.setMode)
  const leave = async () => {
    await signOut()
    setMode(null)
  }
  return (
    <div className="grid">
      {email && <p className="truncate px-2 py-1 text-xs text-cover-muted" title={email}>{email}</p>}
      <button type="button" className={row} onClick={() => setMode('guest')}>Xem sổ mẫu</button>
      <button type="button" className={row} onClick={() => void leave()}>Đăng xuất</button>
    </div>
  )
}
