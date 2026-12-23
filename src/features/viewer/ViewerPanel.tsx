/**
 * Panel xem file bên phải, giống thanh artifact: mở ở MỌI trang, kéo cạnh trái để đổi bề rộng
 * (hoặc phím ← → khi đang chọn tay nắm), phóng to toàn màn hình, Esc để đóng.
 * Điện thoại (< md): phủ toàn màn hình.
 *
 * File luôn đi qua kho trên máy (IndexedDB) -> mở lại không cần mạng, Reader và panel dùng chung một nguồn.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, BookOpenText, Download, FileUp, Maximize2, Minimize2, Search, X } from 'lucide-react'
import { CreateDocument } from '@/features/viewer/CreateDocument'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/features/reader/lib/pdfFile'
import { type LocalDocument } from '@/features/reader/lib/localDocuments'
import { useDocumentData, useDocumentStore, useLocalDocuments } from '@/features/reader/useReaderData'
import { useQueryClient } from '@tanstack/react-query'
import { kindOfDocument, type FileKind } from './lib/fileKind'
import { fileIcon, KIND_LABEL } from './fileIcons'
import { useAddFiles } from './useAddFiles'
import { clampWidth, useViewerStore } from './viewerStore'
import type { ViewerFile } from './FileViewer'

const FileViewer = lazy(() => import('./FileViewer').then((m) => ({ default: m.FileViewer })))

const iconBtn = 'grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground'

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
  const kind = doc ? kindOfDocument(doc) : null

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
      <header className="flex h-11 shrink-0 items-center gap-1 border-b border-border px-2">
        {doc && (
          <button type="button" className={iconBtn} onClick={() => show(null)} aria-label="Về danh sách file">
            <ArrowLeft className="size-4" />
          </button>
        )}
        {kind && <KindIcon kind={kind} className="size-4 shrink-0 text-primary" />}
        <h2 className="min-w-0 flex-1 truncate px-1 text-sm font-medium" title={doc?.fileName}>
          {doc ? doc.fileName : 'Mở file'}
        </h2>
        {doc && <span className="hidden text-[11px] text-muted-foreground sm:inline">{formatBytes(doc.sizeBytes)}</span>}
        {doc && (
          <Link to={`/reader?doc=${encodeURIComponent(doc.id)}`} className={iconBtn} aria-label="Mở trong Split Reader (kèm ghi chú)" title="Mở trong Split Reader">
            <BookOpenText className="size-4" />
          </Link>
        )}
        {doc && <DownloadButton doc={doc} />}
        <button type="button" className={cn(iconBtn, 'max-md:hidden')} onClick={toggleMaximized} aria-label={maximized ? 'Thu nhỏ panel' : 'Phóng to panel'}>
          {maximized ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
        <button type="button" className={iconBtn} onClick={hide} aria-label="Đóng trình xem file">
          <X className="size-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1">{doc ? <PanelFile key={doc.id} doc={doc} /> : <PanelBrowser docs={docs.data ?? []} onOpen={show} />}</div>
    </aside>
  )
}

function KindIcon({ kind, className }: { kind: FileKind; className: string }) {
  const Icon = fileIcon(kind)
  // oxlint-disable-next-line react/static-components -- fileIcon trả component có sẵn trong bảng tra, không tạo mới mỗi lần render
  return <Icon className={className} aria-hidden />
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
      <Download className="size-4" />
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
  if (data.isError) return <p className="p-6 text-sm text-destructive">Không đọc được file trên máy.</p>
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
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2 border-b border-border p-3">
        <CreateDocument onOpen={onOpen} />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground transition hover:border-primary/60 hover:text-foreground disabled:opacity-60"
        >
          <FileUp className="size-4" aria-hidden /> {pending ? 'Đang thêm…' : 'Chọn file từ máy — hoặc kéo thả vào bất kỳ đâu'}
        </button>
        <input ref={input} type="file" multiple hidden aria-label="Chọn file để xem" onChange={(e) => void pick(e.target.files)} />
        <p className="text-[11px] text-muted-foreground">Hỗ trợ PDF, Office, OpenDocument, EPUB, ZIP, notebook, văn bản, ảnh, âm thanh và video. File lưu trên máy này.</p>
        {errors.map((err) => (
          <p key={err} role="alert" className="text-xs text-destructive">
            {err}
          </p>
        ))}
      </div>
      {docs.length > 0 && (
        <label className="mx-3 mt-3 flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-sm">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm file đã mở…" aria-label="Tìm file" className="min-w-0 flex-1 bg-transparent outline-none" />
        </label>
      )}
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="File trên máy">
        {list.map((d) => {
          const kind = kindOfDocument(d)
          return (
            <li key={d.id}>
              <button type="button" onClick={() => onOpen(d.id)} className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm hover:bg-secondary">
                <KindIcon kind={kind} className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{d.fileName}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {KIND_LABEL[kind]} · {formatBytes(d.sizeBytes)}
                </span>
              </button>
            </li>
          )
        })}
        {docs.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted-foreground">Chưa có file nào trên máy này.</li>}
      </ul>
    </div>
  )
}
