/**
 * Duyệt Google Drive như trên drive.google.com: Drive của tôi / Được chia sẻ / Gần đây / thư mục của môn,
 * đường dẫn bấm được, thư mục xếp trước, tìm theo tên trên toàn Drive.
 * Bấm thư mục = đi vào; bấm tệp = tải về máy rồi mở ở trang Đọc và ghi, giống danh sách "Đã đồng bộ".
 */
import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Folder } from 'lucide-react'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { detectKind, KIND_LABEL } from '@/features/viewer/lib/fileKind'
import type { Subject } from '@/types/domain'
import { cn } from '@/lib/cn'
import type { DriveResource } from './driveService'
import { foldersFirst, isOpenable, subjectForPath, type BrowseItem, type BrowseLocation } from './lib/driveBrowse'
import { useDriveFolder } from './useDrive'

type Root = { kind: 'mine' } | { kind: 'shared' } | { kind: 'recent' } | { kind: 'subject'; folderId: string; name: string }
type Crumb = { id: string; name: string }

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

const GOOGLE_LABEL: Record<string, string> = {
  'application/vnd.google-apps.document': 'Google Docs',
  'application/vnd.google-apps.spreadsheet': 'Google Sheets',
  'application/vnd.google-apps.presentation': 'Google Slides',
  'application/vnd.google-apps.drawing': 'Google Drawings',
}
/** Tên loại tệp để hiện cạnh tên. */
export const driveKindLabel = (name: string, mime: string) => GOOGLE_LABEL[mime] ?? KIND_LABEL[detectKind(name, mime)]

interface Props {
  subjects: readonly Subject[]
  synced: readonly DriveResource[]
  pinned: ReadonlySet<string | undefined>
  busy: boolean
  openingId: string | null
  onOpen: (r: DriveResource) => void
}

export function DriveBrowser({ subjects, synced, pinned, busy, openingId, onOpen }: Props) {
  const [root, setRoot] = useState<Root>({ kind: 'mine' })
  const [trail, setTrail] = useState<Crumb[]>([])
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')

  // Gõ xong 300ms mới tìm: không gọi Google mỗi phím
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])

  const searching = query.length >= 2
  const current = trail.at(-1)
  const loc: BrowseLocation = searching
    ? { kind: 'search', text: query }
    : current
      ? { kind: 'folder', id: current.id }
      : root.kind === 'mine' ? { kind: 'folder', id: 'root' }
      : root.kind === 'subject' ? { kind: 'folder', id: root.folderId }
      : root
  const folder = useDriveFolder(loc, true)
  const items = useMemo(() => {
    const all = folder.data?.pages.flatMap((p) => p.items) ?? []
    return loc.kind === 'folder' ? all : foldersFirst(all)
  }, [folder.data, loc.kind])
  const folders = items.filter((i) => i.isFolder)
  const files = items.filter((i) => !i.isFolder)

  const subjectFolders = subjects.filter((s): s is Subject & { driveFolderId: string } => !!s.driveFolderId && !s.isArchived)
  const syncedById = useMemo(() => new Map(synced.map((r) => [r.driveFileId, r])), [synced])

  const goRoot = (r: Root) => {
    setRoot(r)
    setTrail([])
    setText('')
    setQuery('')
  }
  const enter = (item: BrowseItem) => {
    if (searching) {
      // Kết quả tìm kiếm không biết đường dẫn cha: mở thư mục như một gốc mới trong Drive của tôi
      setRoot({ kind: 'mine' })
      setTrail([{ id: item.id, name: item.name }])
      setText('')
      setQuery('')
      return
    }
    setTrail((t) => [...t, { id: item.id, name: item.name }])
  }
  const open = (item: BrowseItem) => {
    const known = syncedById.get(item.id)
    const path = [...(root.kind === 'subject' ? [{ id: root.folderId }] : root.kind === 'mine' ? [{ id: 'root' }] : []), ...trail]
    onOpen({
      id: known?.id ?? item.id,
      driveFileId: item.id,
      name: item.name,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      modifiedAt: item.modifiedAt,
      subjectId: subjectForPath(path, subjects) ?? known?.subjectId ?? null,
    })
  }

  const rootLabel = root.kind === 'mine' ? 'Drive của tôi' : root.kind === 'shared' ? 'Được chia sẻ' : root.kind === 'recent' ? 'Gần đây' : root.name
  const isRoot = (r: Root['kind'], folderId?: string) => !searching && root.kind === r && (r !== 'subject' || (root.kind === 'subject' && root.folderId === folderId))

  const places: { root: Root; label: string; on: boolean }[] = [
    { root: { kind: 'mine' }, label: 'Drive của tôi', on: isRoot('mine') },
    { root: { kind: 'shared' }, label: 'Được chia sẻ', on: isRoot('shared') },
    { root: { kind: 'recent' }, label: 'Gần đây', on: isRoot('recent') },
    ...subjectFolders.map((s) => ({ root: { kind: 'subject', folderId: s.driveFolderId, name: s.name } as const, label: s.name, on: isRoot('subject', s.driveFolderId) })),
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Tìm trong Drive" aria-label="Tìm theo tên trên toàn Google Drive" className={field} />

      <nav aria-label="Vị trí trên Drive" className="flex gap-x-4 overflow-x-auto">
        {places.map((p) => (
          <button key={`${p.root.kind}-${p.label}`} type="button" onClick={() => goRoot(p.root)} aria-current={p.on ? 'location' : undefined}
            className={cn('min-h-10 shrink-0 border-b-2 text-sm', p.on ? 'border-primary font-bold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {p.label}
          </button>
        ))}
      </nav>

      <ol aria-label="Đường dẫn" className="flex min-w-0 flex-wrap items-center gap-0.5 text-sm">
        {searching ? (
          <li className="py-1 text-muted-foreground">Kết quả cho “{query}”</li>
        ) : (
          [{ id: '', name: rootLabel }, ...trail].map((c, i, all) => {
            const last = i === all.length - 1
            return (
              <li key={`${c.id}-${i}`} className="flex min-w-0 items-center gap-0.5">
                {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                <button type="button" disabled={last} aria-current={last ? 'page' : undefined} onClick={() => setTrail(trail.slice(0, i))}
                  className={cn('max-w-48 truncate py-1', last ? 'font-semibold' : 'text-primary hover:underline')}>
                  {c.name}
                </button>
              </li>
            )
          })
        )}
      </ol>

      <div className="min-h-40 flex-1 overflow-y-auto border-t border-foreground/50" aria-busy={folder.isPending}>
        {folder.isPending ? (
          <div>{Array.from({ length: 6 }, (_, i) => <div key={i} className="mt-2 h-10 animate-pulse bg-secondary" />)}</div>
        ) : folder.isError ? (
          <div className="space-y-3 py-6 text-sm">
            <p role="alert" className="text-destructive">{folder.error instanceof Error ? folder.error.message : 'Không đọc được Drive.'}</p>
            <button type="button" onClick={() => void folder.refetch()} className={button.plain}>Thử lại</button>
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">{searching ? 'Không có tệp hay thư mục nào khớp.' : 'Thư mục này trống.'}</p>
        ) : (
          <>
            {folders.length > 0 && (
              <ul aria-label="Thư mục">
                {folders.map((f) => (
                  <li key={f.id} className="border-b border-border">
                    <button type="button" onClick={() => enter(f)} className="flex min-h-11 w-full items-center gap-2.5 text-left text-sm font-semibold hover:bg-secondary">
                      <Folder className="size-5 shrink-0 fill-marker text-edge" aria-hidden />
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{f.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {files.length > 0 && (
              <ul aria-label="Tệp">
                {files.map((f) => <FileRow key={f.id} item={f} pinned={pinned.has(f.id)} loading={openingId === f.id} disabled={busy} onOpen={() => open(f)} />)}
              </ul>
            )}
            {folder.hasNextPage && (
              <button type="button" onClick={() => void folder.fetchNextPage()} disabled={folder.isFetchingNextPage} className={cn(button.quiet, 'my-2 -ml-2.5')}>
                {folder.isFetchingNextPage ? 'Đang tải…' : 'Xem thêm'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function FileRow({ item, pinned, loading, disabled, onOpen }: { item: BrowseItem; pinned: boolean; loading: boolean; disabled: boolean; onOpen: () => void }) {
  const openable = isOpenable(item)
  const meta = [driveKindLabel(item.name, item.mimeType), item.sizeBytes !== null ? formatBytes(item.sizeBytes) : null, item.modifiedAt ? `sửa ${dateFmt.format(new Date(item.modifiedAt))}` : null].filter(Boolean).join(', ')
  const status = loading ? 'Đang tải…' : !openable ? 'Chỉ mở được trên Drive' : pinned ? 'Đã có trên máy' : null
  return (
    <li className="border-b border-border">
      <button type="button" onClick={onOpen} disabled={disabled || !openable} className="flex w-full items-baseline gap-3 py-2 text-left text-sm hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60">
        <span className="min-w-0 flex-1">
          <span className="block [overflow-wrap:anywhere]">{item.name}</span>
          <span className="block text-muted-foreground">{meta}</span>
        </span>
        {status && <span className={cn('shrink-0', pinned && !loading ? 'text-success' : 'text-muted-foreground')}>{status}</span>}
      </button>
    </li>
  )
}
