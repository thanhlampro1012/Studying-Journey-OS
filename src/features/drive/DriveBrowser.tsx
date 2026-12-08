/**
 * Duyệt Google Drive như trên drive.google.com: Drive của tôi / Được chia sẻ / Gần đây / thư mục của môn,
 * đường dẫn bấm được, thư mục xếp trước, lưới hoặc danh sách, tìm theo tên trên toàn Drive.
 * Bấm thư mục = đi vào; bấm file = tải về máy (ghim) rồi mở trong Reader — giống danh sách "Đã đồng bộ".
 */
import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronRight, Clock, Folder, FolderSymlink, HardDrive, LayoutGrid, List, Search, Users } from 'lucide-react'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { detectKind, type FileKind } from '@/features/viewer/lib/fileKind'
import { fileIcon, KIND_LABEL } from '@/features/viewer/fileIcons'
import type { Subject } from '@/types/domain'
import { cn } from '@/lib/cn'
import type { DriveResource } from './driveService'
import { foldersFirst, isOpenable, subjectForPath, type BrowseItem, type BrowseLocation } from './lib/driveBrowse'
import { useDriveFolder } from './useDrive'

type Root = { kind: 'mine' } | { kind: 'shared' } | { kind: 'recent' } | { kind: 'subject'; folderId: string; name: string }
type Crumb = { id: string; name: string }

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

const GOOGLE_KIND: Record<string, { label: string; kind: FileKind }> = {
  'application/vnd.google-apps.document': { label: 'Google Docs', kind: 'docx' },
  'application/vnd.google-apps.spreadsheet': { label: 'Google Sheets', kind: 'xlsx' },
  'application/vnd.google-apps.presentation': { label: 'Google Slides', kind: 'pptx' },
  'application/vnd.google-apps.drawing': { label: 'Google Drawings', kind: 'image' },
}
/** Màu icon theo loại, giống Drive: PDF đỏ, Word xanh, Excel lục, PowerPoint vàng. */
const KIND_TONE: Partial<Record<FileKind, string>> = {
  pdf: 'text-destructive', docx: 'text-info', xlsx: 'text-success', csv: 'text-success', pptx: 'text-warning', image: 'text-destructive',
}

function describe(item: BrowseItem) {
  const google = GOOGLE_KIND[item.mimeType]
  const kind = google?.kind ?? detectKind(item.name, item.mimeType)
  return { kind, label: google?.label ?? KIND_LABEL[kind], Icon: fileIcon(kind), tone: KIND_TONE[kind] ?? 'text-muted-foreground' }
}

const chip = 'pressable flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs'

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
  const [view, setView] = useState<'grid' | 'list'>('grid')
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

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tìm trong Drive"
            aria-label="Tìm theo tên trên toàn Google Drive"
            className="w-full rounded-full border border-border bg-background py-1.5 pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </label>
        <div role="group" aria-label="Kiểu hiển thị" className="flex shrink-0 rounded-md border border-border p-0.5">
          {([['grid', LayoutGrid, 'Dạng lưới'], ['list', List, 'Dạng danh sách']] as const).map(([v, Icon, label]) => (
            <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={label} title={label}
              className={cn('press-icon grid size-7 place-items-center rounded', view === v ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              <Icon className="size-4" aria-hidden />
            </button>
          ))}
        </div>
      </div>

      <nav aria-label="Vị trí trên Drive" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {([['mine', HardDrive, 'Drive của tôi'], ['shared', Users, 'Được chia sẻ'], ['recent', Clock, 'Gần đây']] as const).map(([k, Icon, label]) => (
          <button key={k} type="button" onClick={() => goRoot({ kind: k })} aria-current={isRoot(k) ? 'location' : undefined}
            className={cn(chip, isRoot(k) ? 'border-primary/50 bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground')}>
            <Icon className="size-3.5" aria-hidden /> {label}
          </button>
        ))}
        {subjectFolders.map((s) => (
          <button key={s.id} type="button" onClick={() => goRoot({ kind: 'subject', folderId: s.driveFolderId, name: s.name })}
            aria-current={isRoot('subject', s.driveFolderId) ? 'location' : undefined} title={`Thư mục Drive của môn ${s.name}`}
            className={cn(chip, isRoot('subject', s.driveFolderId) ? 'border-primary/50 bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground')}>
            <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: s.colorHex }} /> {s.name}
          </button>
        ))}
      </nav>

      <ol aria-label="Đường dẫn" className="flex min-w-0 flex-wrap items-center gap-0.5 text-sm">
        {searching ? (
          <li className="px-1 text-muted-foreground">Kết quả cho “{query}”</li>
        ) : (
          [{ id: '', name: rootLabel }, ...trail].map((c, i, all) => {
            const last = i === all.length - 1
            return (
              <li key={`${c.id}-${i}`} className="flex min-w-0 items-center gap-0.5">
                {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                <button type="button" disabled={last} aria-current={last ? 'page' : undefined} onClick={() => setTrail(trail.slice(0, i))}
                  className={cn('max-w-48 truncate rounded px-1.5 py-0.5', last ? 'font-medium text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}>
                  {c.name}
                </button>
              </li>
            )
          })
        )}
      </ol>

      <div className="-mx-1 min-h-40 flex-1 overflow-y-auto px-1" aria-busy={folder.isPending}>
        {folder.isPending ? (
          <div className={cn(view === 'grid' ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : 'space-y-1')}>
            {Array.from({ length: 6 }, (_, i) => <div key={i} className={cn('animate-pulse rounded-lg bg-secondary/60', view === 'grid' ? 'h-24' : 'h-10')} />)}
          </div>
        ) : folder.isError ? (
          <div className="space-y-2 py-6 text-center text-sm">
            <p role="alert" className="text-destructive">{folder.error instanceof Error ? folder.error.message : 'Không đọc được Drive.'}</p>
            <button type="button" onClick={() => void folder.refetch()} className="pressable rounded-md border border-border px-3 py-1.5 hover:bg-secondary">Thử lại</button>
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{searching ? 'Không có file hay thư mục nào khớp.' : 'Thư mục này trống.'}</p>
        ) : (
          <div className="space-y-4">
            {folders.length > 0 && (
              <section aria-label="Thư mục">
                <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">Thư mục</h3>
                <ul className={cn(view === 'grid' ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : 'space-y-0.5')}>
                  {folders.map((f) => {
                    const Icon = f.isShortcut ? FolderSymlink : Folder
                    return (
                      <li key={f.id}>
                        <button type="button" onClick={() => enter(f)} title={f.name}
                          className={cn('pressable flex w-full items-center gap-2.5 text-left text-sm hover:bg-secondary', view === 'grid' ? 'rounded-lg border border-border bg-background/40 px-3 py-2.5' : 'rounded-md px-2 py-2')}>
                          <Icon className="size-4 shrink-0 fill-muted-foreground/25 text-muted-foreground" aria-hidden />
                          <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
            {files.length > 0 && (
              <section aria-label="Tệp">
                <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">Tệp</h3>
                <ul className={cn(view === 'grid' ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : 'space-y-0.5')}>
                  {files.map((f) => (
                    <FileTile key={f.id} item={f} view={view} pinned={pinned.has(f.id)} loading={openingId === f.id} disabled={busy} onOpen={() => open(f)} />
                  ))}
                </ul>
              </section>
            )}
            {folder.hasNextPage && (
              <button type="button" onClick={() => void folder.fetchNextPage()} disabled={folder.isFetchingNextPage} className="px-2 py-1 text-sm text-primary disabled:opacity-60">
                {folder.isFetchingNextPage ? 'Đang tải…' : 'Xem thêm'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function FileTile({ item, view, pinned, loading, disabled, onOpen }: { item: BrowseItem; view: 'grid' | 'list'; pinned: boolean; loading: boolean; disabled: boolean; onOpen: () => void }) {
  const { label, Icon, tone } = describe(item)
  const openable = isOpenable(item)
  const meta = [label, item.sizeBytes !== null ? formatBytes(item.sizeBytes) : null, item.modifiedAt ? dateFmt.format(new Date(item.modifiedAt)) : null].filter(Boolean).join(' · ')
  const status = loading ? 'Đang tải…' : !openable ? 'Không mở được trong app' : pinned ? 'Đã ghim trên máy' : null
  return (
    <li>
      <button type="button" onClick={onOpen} disabled={disabled || !openable} title={openable ? item.name : `${item.name} — loại file Google này chỉ mở được trên Drive`}
        className={cn('pressable relative w-full text-left text-sm hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-55',
          view === 'grid' ? 'flex h-full flex-col gap-2 rounded-lg border border-border bg-background/40 p-3' : 'flex items-center gap-3 rounded-md px-2 py-2')}>
        <Icon className={cn('shrink-0', tone, view === 'grid' ? 'size-7' : 'size-4')} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={cn('block', view === 'grid' ? 'line-clamp-2 break-words' : 'truncate')}>{item.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{status && view === 'list' ? `${meta} · ${status}` : meta}</span>
          {status && view === 'grid' && <span className={cn('mt-0.5 block text-xs', loading ? 'text-primary' : pinned ? 'text-success' : 'text-muted-foreground')}>{status}</span>}
        </span>
        {pinned && !loading && <Check className="absolute right-2 top-2 size-3.5 text-success" aria-label="Đã ghim trên máy" />}
      </button>
    </li>
  )
}
