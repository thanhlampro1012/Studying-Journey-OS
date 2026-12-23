/**
 * Khung xem tệp kẹp bên phải: mở ở MỌI trang, kéo cạnh trái để đổi bề rộng
 * (hoặc phím ← → khi đang chọn tay nắm), phóng to toàn màn hình, Esc để đóng.
 * Điện thoại (< md): phủ toàn màn hình.
 *
 * File luôn đi qua kho trên máy (IndexedDB) -> mở lại không cần mạng, Reader và panel dùng chung một nguồn.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Download, Maximize2, Minimize2, X } from 'lucide-react'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { CreateDocument } from '@/features/viewer/CreateDocument'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { type LocalDocument } from '@/features/reader/lib/localDocuments'
import { useDocumentData, useDocumentStore, useLocalDocuments } from '@/features/reader/useReaderData'
import { useQueryClient } from '@tanstack/react-query'
import { KIND_LABEL, kindOfDocument } from './lib/fileKind'
import { useAddFiles } from './useAddFiles'
import { clampWidth, useViewerStore } from './viewerStore'
import type { ViewerFile } from './FileViewer'

const FileViewer = lazy(() => import('./FileViewer').then((m) => ({ default: m.FileViewer })))

const iconBtn = 'press-icon grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground'

export function ViewerPanel() {
  const { open, docId, width, maximized, show, hide, setWidth, toggleMaximized } = useViewerStore()
  const docs = useLocalDocuments()
  const doc = docId ? (docs.data?.find((d) => d.id === docId) ?? null) : null
  const panel = useRef<HTMLElement>(null)

  // Esc đóng panel (trừ khi đang gõ trong ô nhập)
  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.key !== 'Escape' || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return // hộp thoại khác đang mở: để nó xử lý Esc
      hide()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, hide])

  if (!open) return null

  const startResize = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const right = panel.current?.getBoundingClientRect().right ?? window.innerWidth
    const move = (ev: globalThis.PointerEvent) => setWidth(clampWidth(right - ev.clientX, window.innerWidth))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      document.body.style.userSelect = ''
    }
    document.body.style.userSelect = 'none' // không bôi đen chữ khi đang kéo
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const resizeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setWidth(clampWidth(width + (e.key === 'ArrowLeft' ? 40 : -40), window.innerWidth))
  }

  const shownWidth = clampWidth(width, typeof window === 'undefined' ? 1440 : window.innerWidth)

  return (
    <aside
      ref={panel}
      aria-label="Trình xem file"
      style={maximized ? undefined : { width: shownWidth }}
      className={cn(
        'relative flex min-h-0 shrink-0 flex-col border-l border-border bg-card print:hidden',
        'max-md:fixed max-md:inset-0 max-md:z-40 max-md:!w-full',
        maximized && 'fixed inset-0 z-40 w-full',
      )}
    >
      {!maximized && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để đổi bề rộng panel"
          aria-valuenow={shownWidth}
          tabIndex={0}
          onPointerDown={startResize}
          onKeyDown={resizeKey}
          className="absolute inset-y-0 -left-1 z-10 hidden w-2 cursor-col-resize outline-none hover:bg-primary/30 focus-visible:bg-primary/40 md:block"
        />
      )}
      <header className="flex h-12 shrink-0 items-center border-b border-border px-1.5">
        {doc && (
          <button type="button" className={iconBtn} onClick={() => show(null)} aria-label="Về danh sách file">
            <ArrowLeft className="size-5" aria-hidden />
          </button>
        )}
        <h2 className={cn('min-w-0 flex-1 truncate px-2', doc ? 'text-sm font-semibold' : 'hand text-lg text-primary')} title={doc ? `${doc.fileName} (${formatBytes(doc.sizeBytes)})` : undefined}>
          {doc ? doc.fileName : 'Mở tệp'}
        </h2>
        {doc && (
          <Link to={`/reader?doc=${encodeURIComponent(doc.id)}`} className={button.quiet}>Đọc và ghi</Link>
        )}
        {doc && <DownloadButton doc={doc} />}
        <button type="button" className={cn(iconBtn, 'max-md:hidden')} onClick={toggleMaximized} aria-label={maximized ? 'Thu nhỏ panel' : 'Phóng to panel'}>
          {maximized ? <Minimize2 className="size-5" aria-hidden /> : <Maximize2 className="size-5" aria-hidden />}
        </button>
        <button type="button" className={iconBtn} onClick={hide} aria-label="Đóng trình xem file">
          <X className="size-5" aria-hidden />
        </button>
      </header>
      <div className="min-h-0 flex-1">{doc ? <PanelFile key={doc.id} doc={doc} /> : <PanelBrowser docs={docs.data ?? []} onOpen={show} />}</div>
    </aside>
  )
}

function DownloadButton({ doc }: { doc: LocalDocument }) {
  const store = useDocumentStore()
  const download = async () => {
    const data = await store.getData(doc.id)
    if (!data) return
    const { downloadFile } = await import('./FileViewer')
    downloadFile({ name: doc.fileName, mime: doc.mimeType ?? '', data })
  }
  return (
    <button type="button" className={iconBtn} onClick={() => void download()} aria-label="Tải file về máy">
      <Download className="size-5" aria-hidden />
    </button>
  )
}

function PanelFile({ doc }: { doc: LocalDocument }) {
  const data = useDocumentData(doc.id)
  const queryClient = useQueryClient()
  const store = useDocumentStore()
  useEffect(() => {
    void store
      .markOpened(doc.id)
      .then(() => queryClient.invalidateQueries({ queryKey: ['device', 'documents'] }))
  }, [doc.id, queryClient, store])

  const file = useMemo<ViewerFile | null>(() => (data.data ? { name: doc.fileName, mime: doc.mimeType ?? '', data: data.data } : null), [data.data, doc.fileName, doc.mimeType])
  if (data.isError) return <p className="p-6 text-sm text-destructive">Không đọc được tệp này.</p>
  if (!file) return <p className="p-6 text-sm text-muted-foreground">Đang mở {doc.fileName}…</p>
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Đang mở {doc.fileName}…</p>}>
      <FileViewer file={file} />
    </Suspense>
  )
}

function PanelBrowser({ docs, onOpen }: { docs: LocalDocument[]; onOpen: (id: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const { addFiles, errors, pending } = useAddFiles()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const list = q ? docs.filter((d) => d.fileName.toLowerCase().includes(q) || d.name.toLowerCase().includes(q)) : docs

  const pick = async (files: FileList | null) => {
    const id = await addFiles(Array.from(files ?? []))
    if (input.current) input.current.value = ''
    if (id) onOpen(id)
  }

  return (
    <div className="flex h-full min-h-0 flex-col p-4">
      <p className="text-sm">Kéo tệp thả vào bất kỳ đâu trong StudyOS, hoặc chọn từ máy. Xem được PDF, Word, Excel, PowerPoint, ảnh, âm thanh, video và nhiều loại khác.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={pending} className={button.main}>{pending ? 'Đang thêm…' : 'Chọn tệp từ máy'}</button>
        <CreateDocument onOpen={onOpen} />
      </div>
      <input ref={input} type="file" multiple hidden aria-label="Chọn file để xem" onChange={(e) => void pick(e.target.files)} />
      {errors.map((err) => <p key={err} role="alert" className="mt-2 text-sm text-destructive">{err}</p>)}

      {docs.length > 5 && <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên" aria-label="Tìm file" className={cn(field, 'mt-4')} />}
      {docs.length > 0 && (
        <ul className="mt-4 min-h-0 flex-1 overflow-y-auto border-t border-foreground/50" aria-label="File trên máy">
          {list.map((d) => (
            <li key={d.id} className="border-b border-border">
              <button type="button" onClick={() => onOpen(d.id)} className="group w-full py-2.5 text-left text-sm">
                <span className="line-clamp-2 font-semibold text-primary [overflow-wrap:anywhere] group-hover:underline">{d.fileName}</span>
                <span className="text-muted-foreground">{KIND_LABEL[kindOfDocument(d)]}, {formatBytes(d.sizeBytes)}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="py-3 text-sm text-muted-foreground">Không có tệp nào tên như vậy.</li>}
        </ul>
      )}
    </div>
  )
}
