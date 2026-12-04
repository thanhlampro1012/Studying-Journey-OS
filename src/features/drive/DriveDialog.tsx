/**
 * Hộp thoại Google Drive trong Reader (Cloud Mode): kết nối, Delta Sync, mở / ghim PDF về máy.
 * Quyền chỉ đọc: app không bao giờ sửa hay xóa file trên Drive.
 */
import { useMemo, useState } from 'react'
import { CloudDownload, HardDriveDownload, Link2Off, RefreshCw, X } from 'lucide-react'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { normalizeVi } from '@/lib/search'
import { cn } from '@/lib/cn'
import { DriveError, type DriveResource } from './driveService'
import { startDriveConnect, useDriveActions, useDriveFiles, useDriveStatus } from './useDrive'

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

export function DriveDialog({ onClose, onOpened }: { onClose: () => void; onOpened: (localId: string) => void }) {
  const status = useDriveStatus()
  const connected = status.data?.connected === true
  const files = useDriveFiles(connected)
  const actions = useDriveActions()
  const local = useLocalDocuments()
  const [filter, setFilter] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const pinned = useMemo(() => new Set((local.data ?? []).map((d) => d.driveFileId).filter(Boolean)), [local.data])
  const shown = useMemo(() => {
    const q = normalizeVi(filter)
    return (files.data ?? []).filter((f) => !q || normalizeVi(f.name).includes(q))
  }, [files.data, filter])

  const error = [status.error, files.error, actions.sync.error, actions.open.error, actions.disconnect.error].find(Boolean)
  const needsReconnect = error instanceof DriveError && error.reconnect

  const sync = () =>
    actions.sync.mutate(undefined, {
      onSuccess: (s) =>
        setNotice(s.mode === 'delta' ? `Đã đồng bộ thay đổi: ${s.added} file mới/sửa, ${s.removed} file bị gỡ.` : `Đã quét toàn bộ: ${s.added} file PDF.`),
    })
  const open = (r: DriveResource) =>
    actions.open.mutate(r, {
      onSuccess: (doc) => {
        onOpened(doc.id)
        onClose()
      },
    })

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-title"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="animate-dialog-in flex max-h-[85vh] w-full max-w-lg flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <div className="flex items-center justify-between">
          <h2 id="drive-title" className="font-semibold">
            Google Drive
          </h2>
          <button type="button" onClick={onClose} className="press-icon rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="Đóng" autoFocus>
            <X className="size-4" />
          </button>
        </div>

        {status.isPending ? (
          <div className="h-16 animate-pulse rounded-md bg-secondary/60" aria-label="Đang kiểm tra kết nối" />
        ) : !connected || needsReconnect ? (
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Kết nối để đọc giáo trình PDF trên Drive ngay trong Split Reader. StudyOS chỉ xin quyền <strong className="text-foreground">xem</strong>,
              không sửa hay xóa file nào. Bạn không phải đăng nhập lại mỗi giờ.
            </p>
            <button type="button" onClick={startDriveConnect} className="pressable flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <CloudDownload className="size-4" aria-hidden /> {needsReconnect ? 'Kết nối lại Google Drive' : 'Kết nối Google Drive'}
            </button>
          </section>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Lọc theo tên (không cần dấu)"
                aria-label="Lọc tài liệu Drive"
                className="min-w-0 flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              />
              <button
                type="button"
                onClick={sync}
                disabled={actions.sync.isPending}
                className="pressable flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60"
              >
                <RefreshCw className={cn('size-4', actions.sync.isPending && 'animate-spin')} aria-hidden /> Đồng bộ
              </button>
            </div>

            <ul className="-mx-1 min-h-24 flex-1 space-y-0.5 overflow-y-auto" aria-label="Tài liệu PDF trên Drive" aria-busy={files.isPending}>
              {files.isPending && <li className="h-10 animate-pulse rounded-md bg-secondary/60" />}
              {files.data && shown.length === 0 && (
                <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                  {filter ? 'Không có file nào khớp.' : 'Chưa thấy PDF nào. Bấm "Đồng bộ" sau khi thêm file vào Drive.'}
                </li>
              )}
              {shown.map((f) => {
                const isPinned = pinned.has(f.driveFileId)
                const busy = actions.open.isPending && actions.open.variables.driveFileId === f.driveFileId
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => open(f)}
                      disabled={actions.open.isPending}
                      className="pressable flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-secondary disabled:opacity-60"
                    >
                      <HardDriveDownload className={cn('size-4 shrink-0', isPinned ? 'text-success' : 'text-muted-foreground')} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{f.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {[f.sizeBytes !== null ? formatBytes(f.sizeBytes) : null, f.modifiedAt ? `sửa ${dateFmt.format(new Date(f.modifiedAt))}` : null, isPinned ? 'đã ghim trên máy' : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <span className="text-xs text-primary">{busy ? 'Đang tải…' : isPinned ? 'Mở' : 'Tải & mở'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <button
              type="button"
              onClick={() => window.confirm('Ngắt kết nối Google Drive? StudyOS sẽ thu hồi quyền; PDF đã ghim trên máy vẫn còn.') && actions.disconnect.mutate()}
              className="pressable flex items-center gap-1.5 self-start rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-destructive"
            >
              <Link2Off className="size-3.5" aria-hidden /> Ngắt kết nối
            </button>
          </>
        )}

        {error && !needsReconnect && (
          <p role="alert" className="text-sm text-destructive">
            {error instanceof Error ? error.message : 'Có lỗi xảy ra.'}
          </p>
        )}
        {notice && !error && (
          <p role="status" className="text-sm text-success">
            {notice}
          </p>
        )}
      </div>
    </div>
  )
}
