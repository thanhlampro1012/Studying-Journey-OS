/**
 * Hộp thoại Google Drive trong Reader (Cloud Mode): kết nối, Delta Sync, mở / ghim file về máy (PDF, Office, ảnh, Google Docs...).
 * Quyền chỉ đọc: app không bao giờ sửa hay xóa file trên Drive.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { CloudDownload, FileSearch, HardDriveDownload, Link2Off, RefreshCw, ScanSearch, X } from 'lucide-react'
import { useAuth } from '@/app/session/AuthProvider'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { detectKind } from '@/features/viewer/lib/fileKind'
import { KIND_LABEL } from '@/features/viewer/fileIcons'
import { useSubjects } from '@/features/subjects/useSubjects'
import { normalizeVi } from '@/lib/search'
import { cn } from '@/lib/cn'
import { DriveBrowser } from './DriveBrowser'
import { DriveError, type DriveResource, type SyncSummary } from './driveService'
import { folderSignature, needsFullSync, readSyncedSignature, writeSyncedSignature } from './lib/folderLinks'
import { pickerAvailable, startDriveConnect, useDriveActions, useDriveFiles, useDriveStatus } from './useDrive'

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Bộ lọc theo môn: tất cả / chưa gắn môn / id môn. */
type SubjectFilter = 'all' | 'none' | (string & {})

function summaryText(s: SyncSummary): string {
  const linked = s.linked > 0 ? ` ${s.linked} file gắn được môn theo folder.` : ''
  return s.mode === 'delta'
    ? `Đã đồng bộ thay đổi: ${s.added} file mới/sửa, ${s.removed} file bị gỡ.${linked}`
    : `Đã quét toàn bộ: ${s.added} file${s.removed > 0 ? `, gỡ ${s.removed} file không còn trên Drive` : ''}.${linked}`
}

const GOOGLE_LABEL: Record<string, string> = {
  'application/vnd.google-apps.document': 'Google Docs',
  'application/vnd.google-apps.spreadsheet': 'Google Sheets',
  'application/vnd.google-apps.presentation': 'Google Slides',
}
/** Nhãn loại file cạnh tên (file Google được xuất ra PDF khi mở). */
const driveKindLabel = (name: string, mime: string) => GOOGLE_LABEL[mime] ?? KIND_LABEL[detectKind(name, mime)]

export function DriveDialog({ onClose, onOpened }: { onClose: () => void; onOpened: (localId: string) => void }) {
  const status = useDriveStatus()
  const connected = status.data?.connected === true
  const files = useDriveFiles(connected)
  const actions = useDriveActions()
  const local = useLocalDocuments()
  const subjects = useSubjects()
  const { userId } = useAuth()
  const [filter, setFilter] = useState('')
  const [visibleCount, setVisibleCount] = useState(80)
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all')
  const [notice, setNotice] = useState<string | null>(null)
  /** Mặc định duyệt theo thư mục như trên Drive; "Đã đồng bộ" là danh sách phẳng có lọc theo môn (đọc được cả khi Google chậm). */
  const [tab, setTab] = useState<'browse' | 'synced'>('browse')

  const subjectById = useMemo(() => new Map((subjects.data ?? []).map((s) => [s.id, s])), [subjects.data])
  const signature = useMemo(() => (subjects.data ? folderSignature(subjects.data) : null), [subjects.data])

  const pinned = useMemo(() => new Set((local.data ?? []).map((d) => d.driveFileId).filter(Boolean)), [local.data])
  const shown = useMemo(() => {
    const q = normalizeVi(filter)
    return (files.data ?? []).filter((f) => {
      if (subjectFilter === 'none' ? f.subjectId !== null : subjectFilter !== 'all' && f.subjectId !== subjectFilter) return false
      return !q || normalizeVi(f.name).includes(q)
    })
  }, [files.data, filter, subjectFilter])

  /** Chỉ hiện môn đang có file, kèm số file -> danh sách lọc ngắn, không có lựa chọn rỗng. */
  const subjectOptions = useMemo(() => {
    const counts = new Map<string | null, number>()
    for (const f of files.data ?? []) counts.set(f.subjectId, (counts.get(f.subjectId) ?? 0) + 1)
    const linked = [...subjectById.values()].filter((s) => counts.has(s.id)).map((s) => ({ id: s.id, name: s.name, count: counts.get(s.id) ?? 0 }))
    return { linked, unlinked: counts.get(null) ?? 0 }
  }, [files.data, subjectById])

  const error = [status.error, files.error, actions.sync.error, actions.open.error, actions.pick.error, actions.disconnect.error].find(Boolean)
  const needsReconnect = error instanceof DriveError && error.reconnect

  const runSync = (full: boolean) => {
    const sigAtStart = signature
    actions.sync.mutate(full, {
      onError: () => setNotice(null),
      onSuccess: (s) => {
        setNotice(summaryText(s))
        // Quét toàn bộ đã gắn môn theo folder hiện tại -> nhớ lại, lần sau chỉ cần Delta Sync
        if (s.mode === 'full' && userId && sigAtStart !== null) writeSyncedSignature(localStorage, userId, sigAtStart)
      },
    })
  }
  const sync = () => runSync(signature !== null && userId !== null && needsFullSync(signature, readSyncedSignature(localStorage, userId)))

  // Mở hộp thoại sau khi vừa gắn / đổi folder môn -> tự quét lại một lần để file cũ được gắn đúng môn
  const autoSynced = useRef(false)
  useEffect(() => {
    if (autoSynced.current || !connected || needsReconnect || !userId) return
    const first = status.data?.initialSyncPending
    if (!first && (signature === null || !needsFullSync(signature, readSyncedSignature(localStorage, userId)))) return
    autoSynced.current = true
    setNotice(first ? 'Đã kết nối. Đang đồng bộ tài liệu lần đầu…' : 'Folder của môn vừa thay đổi, đang quét lại Drive để gắn tài liệu vào môn…')
    runSync(true)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- chạy một lần khi đủ dữ liệu; runSync đổi mỗi render
  }, [connected, needsReconnect, signature, userId, status.data?.initialSyncPending])
  const open = (r: DriveResource) =>
    actions.open.mutate(r, {
      onSuccess: (doc) => {
        onOpened(doc.id)
        onClose()
      },
    })
  const pick = () =>
    actions.pick.mutate(files.data ?? [], {
      onSuccess: (doc) => {
        if (!doc) return // đóng Picker: giữ nguyên hộp thoại
        onOpened(doc.id)
        onClose()
      },
    })
  const busy = actions.open.isPending || actions.pick.isPending
  const ready = connected && !needsReconnect && !status.isPending && !status.isError

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-title"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className={cn('animate-dialog-in flex max-h-[85vh] w-full flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-soft', ready ? 'h-[85vh] max-w-3xl' : 'max-w-lg')}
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
        ) : status.isError ? (
          <button type="button" onClick={() => void status.refetch()} disabled={status.isFetching}
            className="pressable rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60">
            Kiểm tra lại kết nối
          </button>
        ) : !connected || needsReconnect ? (
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Kết nối để mở giáo trình, slide, file Word/Excel, ảnh trên Drive ngay trong Split Reader. StudyOS chỉ xin quyền <strong className="text-foreground">xem</strong>,
              không sửa hay xóa file nào. Bạn không phải đăng nhập lại mỗi giờ.
            </p>
            <button type="button" onClick={startDriveConnect} className="pressable flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <CloudDownload className="size-4" aria-hidden /> {needsReconnect ? 'Kết nối lại Google Drive' : 'Kết nối Google Drive'}
            </button>
          </section>
        ) : (
          <>
            <div role="tablist" aria-label="Cách xem Drive" className="flex gap-1 border-b border-border">
              {([['browse', 'Duyệt thư mục'], ['synced', `Đã đồng bộ (${files.data?.length ?? 0})`]] as const).map(([t, label]) => (
                <button key={t} type="button" role="tab" id={`drive-tab-${t}`} aria-selected={tab === t} aria-controls={`drive-panel-${t}`} onClick={() => setTab(t)}
                  className={cn('-mb-px border-b-2 px-3 py-1.5 text-sm transition-colors', tab === t ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                  {label}
                </button>
              ))}
            </div>

            {tab === 'browse' ? (
              <div role="tabpanel" id="drive-panel-browse" aria-labelledby="drive-tab-browse" className="flex min-h-0 flex-1 flex-col">
                <DriveBrowser
                  subjects={subjects.data ?? []}
                  synced={files.data ?? []}
                  pinned={pinned}
                  busy={busy}
                  openingId={actions.open.isPending ? actions.open.variables.driveFileId : null}
                  onOpen={open}
                />
              </div>
            ) : (
            <div role="tabpanel" id="drive-panel-synced" aria-labelledby="drive-tab-synced" className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={filter}
                onChange={(e) => { setFilter(e.target.value); setVisibleCount(80) }}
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
              {pickerAvailable && (
                <button
                  type="button"
                  onClick={pick}
                  disabled={busy}
                  title="Mở hộp chọn tệp của Google: tìm kiếm, duyệt folder, xem gần đây"
                  className="pressable flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60"
                >
                  <FileSearch className="size-4" aria-hidden /> {actions.pick.isPending ? 'Đang mở…' : 'Duyệt Drive'}
                </button>
              )}
            </div>

            {(subjectOptions.linked.length > 0 || subjectFilter !== 'all') && (
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0 text-muted-foreground">Môn</span>
                <select
                  value={subjectFilter}
                  onChange={(e) => { setSubjectFilter(e.target.value); setVisibleCount(80) }}
                  className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <option value="all">Tất cả ({files.data?.length ?? 0})</option>
                  {subjectOptions.linked.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.count})
                    </option>
                  ))}
                  {subjectOptions.unlinked > 0 && <option value="none">Chưa gắn môn ({subjectOptions.unlinked})</option>}
                </select>
              </label>
            )}

            <ul className="-mx-1 min-h-24 flex-1 space-y-0.5 overflow-y-auto" aria-label="Tài liệu trên Drive" aria-busy={files.isPending}>
              {files.isPending && <li className="h-10 animate-pulse rounded-md bg-secondary/60" />}
              {files.data && !actions.sync.isPending && shown.length === 0 && (
                <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                  {filter ? 'Không có file nào khớp.' : 'Chưa thấy tài liệu nào. Bấm "Đồng bộ" sau khi thêm file vào Drive.'}
                </li>
              )}
              {shown.slice(0, visibleCount).map((f) => {
                const isPinned = pinned.has(f.driveFileId)
                const loading = actions.open.isPending && actions.open.variables.driveFileId === f.driveFileId
                const subject = f.subjectId ? subjectById.get(f.subjectId) : undefined
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => open(f)}
                      disabled={busy}
                      className="pressable flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-secondary disabled:opacity-60"
                    >
                      <HardDriveDownload className={cn('size-4 shrink-0', isPinned ? 'text-success' : 'text-muted-foreground')} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{f.name}</span>
                        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                          {subject && (
                            <span className="flex shrink-0 items-center gap-1 text-foreground/80">
                              <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: subject.colorHex }} />
                              {subject.name}
                              <span aria-hidden>·</span>
                            </span>
                          )}
                          <span className="truncate">
                          {[driveKindLabel(f.name, f.mimeType), f.sizeBytes !== null ? formatBytes(f.sizeBytes) : null, f.modifiedAt ? `sửa ${dateFmt.format(new Date(f.modifiedAt))}` : null, isPinned ? 'đã ghim trên máy' : null]
                            .filter(Boolean)
                            .join(' · ')}
                          </span>
                        </span>
                      </span>
                      <span className="text-xs text-primary">{loading ? 'Đang tải…' : isPinned ? 'Mở' : 'Tải & mở'}</span>
                    </button>
                  </li>
                )
              })}
              {visibleCount < shown.length && <li><button type="button" className="px-2 py-2 text-sm text-primary" onClick={() => setVisibleCount((n) => n + 80)}>
                Xem thêm ({Math.min(visibleCount, shown.length)}/{shown.length})
              </button></li>}
            </ul>
            </div>
            )}

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => runSync(true)}
                disabled={actions.sync.isPending}
                title="Dùng khi bạn vừa di chuyển folder trên Drive: Delta Sync chỉ thấy file đổi, không thấy folder bị chuyển"
                className="pressable flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-60"
              >
                <ScanSearch className="size-3.5" aria-hidden /> Quét lại toàn bộ
              </button>
              <button
                type="button"
                onClick={() => window.confirm('Ngắt kết nối Google Drive? StudyOS sẽ thu hồi quyền; file đã ghim trên máy vẫn còn.') && actions.disconnect.mutate()}
                className="pressable flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-destructive"
              >
                <Link2Off className="size-3.5" aria-hidden /> Ngắt kết nối
              </button>
            </div>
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
