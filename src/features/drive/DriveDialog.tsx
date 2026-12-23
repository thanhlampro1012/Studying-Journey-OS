/**
 * Hộp thoại Google Drive (khi có tài khoản): kết nối, đồng bộ phần thay đổi, mở tệp và cất về máy (PDF, Office, ảnh, Google Docs...).
 * Quyền chỉ đọc: app không bao giờ sửa hay xóa file trên Drive.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { useAuth } from '@/app/session/AuthProvider'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { useSubjects } from '@/features/subjects/useSubjects'
import { normalizeVi } from '@/lib/search'
import { cn } from '@/lib/cn'
import { DriveBrowser, driveKindLabel } from './DriveBrowser'
import { DriveError, type DriveResource, type SyncSummary } from './driveService'
import { folderSignature, needsFullSync, readSyncedSignature, writeSyncedSignature } from './lib/folderLinks'
import { pickerAvailable, startDriveConnect, useDriveActions, useDriveFiles, useDriveStatus } from './useDrive'

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Bộ lọc theo môn: tất cả / chưa gắn môn / id môn. */
type SubjectFilter = 'all' | 'none' | (string & {})

function summaryText(s: SyncSummary): string {
  const linked = s.linked > 0 ? ` ${s.linked} tệp đã vào đúng môn.` : ''
  return s.mode === 'delta'
    ? `Xong: ${s.added} tệp mới hoặc vừa sửa, ${s.removed} tệp bị gỡ.${linked}`
    : `Đã xem hết Drive: ${s.added} tệp${s.removed > 0 ? `, gỡ ${s.removed} tệp không còn nữa` : ''}.${linked}`
}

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
    setNotice(first ? 'Đã kết nối. Đang lấy danh sách tài liệu lần đầu…' : 'Thư mục của môn vừa đổi, đang xếp lại tài liệu vào từng môn…')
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
    <Dialog title="Google Drive" onClose={onClose} className={ready ? 'max-w-3xl' : undefined}>
      <div className={cn('flex flex-col gap-4', ready && 'h-[70dvh]')}>
        {status.isPending ? (
          <div className="h-16 animate-pulse bg-secondary" aria-label="Đang kiểm tra kết nối" />
        ) : status.isError ? (
          <button type="button" onClick={() => void status.refetch()} disabled={status.isFetching} className={cn(button.plain, 'self-start')}>Kiểm tra lại kết nối</button>
        ) : !connected || needsReconnect ? (
          <section className="space-y-4">
            <p>Nối một lần là mở được giáo trình, slide, Word, Excel trên Drive ngay cạnh trang ghi chú. StudyOS chỉ xin quyền <strong>xem</strong>, không sửa hay xóa tệp nào của bạn.</p>
            <button type="button" onClick={startDriveConnect} className={button.main}>{needsReconnect ? 'Kết nối lại Google Drive' : 'Kết nối Google Drive'}</button>
          </section>
        ) : (
          <>
            <div role="tablist" aria-label="Cách xem Drive" className="flex gap-5 border-b border-border">
              {([['browse', 'Duyệt thư mục'], ['synced', `Đã đồng bộ (${files.data?.length ?? 0})`]] as const).map(([t, label]) => (
                <button key={t} type="button" role="tab" id={`drive-tab-${t}`} aria-selected={tab === t} aria-controls={`drive-panel-${t}`} onClick={() => setTab(t)}
                  className={cn('-mb-px min-h-10 border-b-2 text-sm', tab === t ? 'border-primary font-bold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                  {label}
                </button>
              ))}
            </div>

            {tab === 'browse' ? (
              <div role="tabpanel" id="drive-panel-browse" aria-labelledby="drive-tab-browse" className="flex min-h-0 flex-1 flex-col">
                <DriveBrowser subjects={subjects.data ?? []} synced={files.data ?? []} pinned={pinned} busy={busy} openingId={actions.open.isPending ? actions.open.variables.driveFileId : null} onOpen={open} />
              </div>
            ) : (
              <div role="tabpanel" id="drive-panel-synced" aria-labelledby="drive-tab-synced" className="flex min-h-0 flex-1 flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input value={filter} onChange={(e) => { setFilter(e.target.value); setVisibleCount(80) }} placeholder="Tìm theo tên, không cần dấu" aria-label="Lọc tài liệu Drive" className={cn(field, 'mt-0 w-auto min-w-40 flex-1')} />
                  {(subjectOptions.linked.length > 0 || subjectFilter !== 'all') && (
                    <select value={subjectFilter} onChange={(e) => { setSubjectFilter(e.target.value); setVisibleCount(80) }} aria-label="Lọc theo môn" className={cn(field, 'mt-0 w-auto')}>
                      <option value="all">Tất cả môn ({files.data?.length ?? 0})</option>
                      {subjectOptions.linked.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.count})</option>)}
                      {subjectOptions.unlinked > 0 && <option value="none">Chưa gắn môn ({subjectOptions.unlinked})</option>}
                    </select>
                  )}
                  {pickerAvailable && <button type="button" onClick={pick} disabled={busy} className={button.plain}>{actions.pick.isPending ? 'Đang mở…' : 'Chọn bằng cửa sổ của Google'}</button>}
                </div>

                <ul className="min-h-24 flex-1 overflow-y-auto border-t border-foreground/50" aria-label="Tài liệu trên Drive" aria-busy={files.isPending}>
                  {files.isPending && <li className="mt-2 h-10 animate-pulse bg-secondary" />}
                  {files.data && !actions.sync.isPending && shown.length === 0 && (
                    <li className="py-5 text-sm text-muted-foreground">{filter ? 'Không có tệp nào khớp.' : 'Chưa thấy tài liệu nào. Vừa thêm tệp vào Drive thì bấm “Cập nhật”.'}</li>
                  )}
                  {shown.slice(0, visibleCount).map((f) => {
                    const loading = actions.open.isPending && actions.open.variables.driveFileId === f.driveFileId
                    const subject = f.subjectId ? subjectById.get(f.subjectId)?.name : undefined
                    const meta = [subject, driveKindLabel(f.name, f.mimeType), f.sizeBytes !== null ? formatBytes(f.sizeBytes) : null, f.modifiedAt ? `sửa ${dateFmt.format(new Date(f.modifiedAt))}` : null].filter(Boolean).join(', ')
                    return (
                      <li key={f.id} className="border-b border-border">
                        <button type="button" onClick={() => open(f)} disabled={busy} className="flex w-full items-baseline gap-3 py-2 text-left text-sm hover:bg-secondary disabled:opacity-60">
                          <span className="min-w-0 flex-1">
                            <span className="block [overflow-wrap:anywhere]">{f.name}</span>
                            <span className="block text-muted-foreground">{meta}</span>
                          </span>
                          <span className={cn('shrink-0', pinned.has(f.driveFileId) ? 'text-success' : 'text-primary')}>{loading ? 'Đang tải…' : pinned.has(f.driveFileId) ? 'Đã có trên máy' : 'Tải về và mở'}</span>
                        </button>
                      </li>
                    )
                  })}
                  {visibleCount < shown.length && (
                    <li><button type="button" className={cn(button.quiet, 'my-2 -ml-2.5')} onClick={() => setVisibleCount((n) => n + 80)}>Xem thêm (đang hiện {Math.min(visibleCount, shown.length)} trên {shown.length})</button></li>
                  )}
                </ul>
              </div>
            )}

            <div className="-ml-2.5 flex flex-wrap items-center gap-1">
              <button type="button" onClick={sync} disabled={actions.sync.isPending} className={button.quiet}>{actions.sync.isPending ? 'Đang cập nhật…' : 'Cập nhật'}</button>
              <button type="button" onClick={() => runSync(true)} disabled={actions.sync.isPending} title="Dùng khi vừa chuyển thư mục sang chỗ khác trên Drive" className={cn(button.quiet, 'text-muted-foreground')}>Xem lại từ đầu</button>
              <button
                type="button"
                onClick={() => window.confirm('Ngắt kết nối Google Drive? Tệp đã tải về máy vẫn còn.') && actions.disconnect.mutate()}
                className={cn(button.quiet, 'text-muted-foreground hover:text-destructive')}
              >
                Ngắt kết nối
              </button>
            </div>
          </>
        )}

        {error && !needsReconnect && <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : 'Có lỗi xảy ra.'}</p>}
        {notice && !error && <p role="status" className="text-sm text-success">{notice}</p>}
      </div>
    </Dialog>
  )
}
