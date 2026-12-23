/**
 * Ô trạng thái đồng bộ ở thanh bên (chỉ Cloud Mode): "Đã đồng bộ" / "Đang gửi 3 thay đổi" /
 * "Mất mạng, 3 thay đổi chờ" / "2 thay đổi lỗi" + nút Thử lại / Bỏ.
 * Kèm thông báo khi một ghi chú bị sửa ở thiết bị khác và bản của bạn được lưu thành bản sao.
 */
import { Cloud, CloudOff, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSyncStatusStore } from '@/sync/syncStatusStore'

function label(state: string, pending: number, failed: number): string {
  if (state === 'offline') return pending ? `Mất mạng, ${pending} thay đổi chờ gửi` : 'Mất mạng, vẫn học được'
  if (state === 'paused') return 'Đăng nhập lại tài khoản ban đầu để tiếp tục đồng bộ'
  if (pending === 0) return failed ? 'Chưa đồng bộ xong' : 'Đã đồng bộ'
  return state === 'waiting' ? `Mạng chập chờn, ${pending} thay đổi chờ` : `Đang gửi ${pending} thay đổi`
}

export function SyncIndicator() {
  const enabled = useSyncStatusStore((s) => s.enabled)
  const { state, pending, failed, lastError } = useSyncStatusStore((s) => s.snapshot)
  const retry = useSyncStatusStore((s) => s.retry)
  const discard = useSyncStatusStore((s) => s.discard)
  if (!enabled) return null

  const Icon = state === 'offline' ? CloudOff : pending > 0 && state === 'syncing' ? LoaderCircle : Cloud
  return (
    <div className="space-y-1 px-2 text-xs" aria-live="polite">
      <p
        className={cn('flex items-center gap-1.5 text-cover-muted', state === 'offline' && 'text-cover-foreground')}
        title={lastError ?? undefined}
      >
        <Icon className={cn('size-3.5 shrink-0', Icon === LoaderCircle && 'animate-spin')} aria-hidden />
        {label(state, pending, failed)}
      </p>
      {failed > 0 && (
        <div className="rounded-sm bg-card p-2 text-card-foreground">
          <p className="flex items-center gap-1.5 font-medium text-destructive" title={lastError ?? undefined}>
            <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
            {failed} thay đổi không gửi được
          </p>
          <div className="mt-1 flex gap-1">
            <button type="button" onClick={retry} className="rounded px-1.5 py-0.5 hover:bg-secondary active:scale-95">
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => window.confirm('Bỏ các thay đổi lỗi? Chúng sẽ không được lưu lên máy chủ.') && discard()}
              className="rounded px-1.5 py-0.5 text-muted-foreground hover:bg-secondary active:scale-95"
            >
              Bỏ
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function ConflictNotices() {
  const conflicts = useSyncStatusStore((s) => s.conflicts)
  const dismiss = useSyncStatusStore((s) => s.dismissConflict)
  if (conflicts.length === 0) return null
  return (
    <div className="fixed right-6 bottom-24 z-50 flex w-80 flex-col gap-2 print:hidden">
      {conflicts.map((c) => (
        <div key={c.id} role="status" className="toast rounded-md border border-border bg-card p-3 text-sm shadow-soft">
          <div className="flex items-start gap-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <p className="flex-1">
              Trang ghi chú này vừa được sửa ở máy khác. Bản bạn viết ở đây được giữ thành <strong>{c.title}</strong>.
            </p>
            <button type="button" onClick={() => dismiss(c.id)} aria-label="Đóng thông báo" className="press-icon -mr-1 -mt-1 grid size-8 place-items-center rounded-md hover:bg-secondary">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
