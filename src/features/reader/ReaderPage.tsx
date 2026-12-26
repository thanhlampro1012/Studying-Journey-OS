/**
 * Split-Screen Study Reader: trái = tài liệu (PDF, ảnh, Word, Excel, PowerPoint, code...), phải = ghi chú
 * Markdown/LaTeX/code của môn đó. PDF có thêm nhớ trang + tạo thẻ Alt+N; loại khác dùng trình xem chung (viewer/).
 * Tài liệu đang mở nằm trên URL (?doc=) -> F5 hay mở từ Ctrl+K đều về đúng chỗ.
 * Trang này được lazy-load: pdf.js (~1.6MB) chỉ tải khi người dùng mở Reader.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { BookOpenText, Layers, TriangleAlert } from 'lucide-react'
import { MistakeFormDialog } from '@/features/mistakes/MistakeFormDialog'
import { DocumentBar } from './DocumentBar'
import { NotesPanel } from './NotesPanel'
import { PdfViewer } from './PdfViewer'
import { QuickCaptureDialog } from './QuickCaptureDialog'
import { useDocumentCards, useQuickCaptureShortcut } from './useCards'
import { usePdfDocument } from './usePdfDocument'
import { useDocumentActions, useDocumentData, useDocumentStore, useLocalDocuments } from './useReaderData'
import { kindOfDocument } from '@/features/viewer/lib/fileKind'
import { type LocalDocument } from './lib/localDocuments'

const FileViewer = lazy(() => import('@/features/viewer/FileViewer').then((m) => ({ default: m.FileViewer })))

const SAVE_PAGE_DELAY_MS = 600

export default function ReaderPage() {
  const [params, setParams] = useSearchParams()
  const docs = useLocalDocuments()
  const docId = params.get('doc')
  const subjectParam = params.get('subject')
  const current = docs.data?.find((d) => d.id === docId) ?? null

  const select = (id: string | null) => {
    setFocusNoteId(null) // người dùng tự đổi tài liệu -> bỏ yêu cầu mở ghi chú cũ
    setParams(id ? { doc: id } : {}, { replace: true })
  }

  // ?page=12 (mở từ thẻ ôn tập / lỗi sai / câu hỏi): nhảy tới trang đó MỘT lần rồi xóa khỏi URL,
  // để F5 sau đó vẫn về trang đọc gần nhất chứ không bị kẹt ở trang 12.
  const [jump, setJump] = useState<{ doc: string; page: number } | null>(null)
  const pageParam = Number(params.get('page'))
  useEffect(() => {
    if (!docId || !(pageParam > 0)) return
    setJump({ doc: docId, page: Math.floor(pageParam) })
    setParams({ doc: docId }, { replace: true })
  }, [docId, pageParam, setParams])
  const jumpPage = jump && jump.doc === current?.id ? jump.page : null

  // ?note=<id> (mở từ Ctrl+K): chọn ghi chú đó ở cột phải, cũng xóa khỏi URL sau khi đọc
  const [focusNoteId, setFocusNoteId] = useState<string | null>(null)
  const noteParam = params.get('note')
  useEffect(() => {
    if (!noteParam) return
    setFocusNoteId(noteParam)
    const next = new URLSearchParams(params)
    next.delete('note')
    setParams(next, { replace: true })
  }, [noteParam, params, setParams])

  // Mở Reader lần đầu hoặc đi từ ?subject=<id>&page=<n>: chọn tài liệu khớp môn (ưu tiên PDF khi có ?page=), giữ nguyên ?page=
  useEffect(() => {
    if (docId || !docs.data?.length) return
    const candidates = subjectParam ? docs.data.filter((d) => d.subjectId === subjectParam) : docs.data
    const pool = candidates.length > 0 ? candidates : docs.data
    const target = pageParam > 0 ? (pool.find((d) => kindOfDocument(d) === 'pdf') ?? pool[0]) : pool[0]
    if (!target) return
    const next = new URLSearchParams()
    next.set('doc', target.id)
    if (pageParam > 0) next.set('page', String(Math.floor(pageParam)))
    setParams(next, { replace: true })
  }, [docs.data, docId, subjectParam, pageParam, setParams])

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Trang toàn màn hình không có tiêu đề hiển thị; h1 ẩn giữ cấu trúc tiêu đề cho trình đọc màn hình */}
      <h1 className="sr-only">Split Reader</h1>
      <DocumentBar current={current} onSelect={select} />
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-rows-1">
        <section className="min-h-0 border-b border-border lg:border-b-0 lg:border-r" aria-label="Tài liệu">
          {!current ? (
            <EmptyPdf hasDocs={(docs.data?.length ?? 0) > 0} />
          ) : kindOfDocument(current) === 'pdf' ? (
            <PdfPane key={`${current.id}-${jumpPage ?? ''}`} doc={current} initialPage={jumpPage ?? current.lastPage} />
          ) : (
            <FilePane key={current.id} doc={current} />
          )}
        </section>
        <section className="min-h-0" aria-label="Ghi chú">
          <NotesPanel subjectId={current?.subjectId ?? subjectParam ?? null} focusNoteId={focusNoteId} />
        </section>
      </div>
    </div>
  )
}

function PdfPane({ doc, initialPage }: { doc: LocalDocument; initialPage: number }) {
  const data = useDocumentData(doc.id)
  const pdf = usePdfDocument(data.data ?? null)
  const { saveProgress } = useDocumentActions()
  const [page, setPage] = useState(initialPage)
  const saveTimer = useRef<number | undefined>(undefined)
  const capture = useQuickCaptureShortcut(pdf.status === 'ready')
  const cards = useDocumentCards(doc.id)
  const [toast, setToast] = useState<string | null>(null)
  const [mistakeDraft, setMistakeDraft] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2500)
    return () => window.clearTimeout(id)
  }, [toast])

  const changePage = (next: number) => {
    setPage(next)
    if (pdf.status !== 'ready') return
    window.clearTimeout(saveTimer.current)
    const total = pdf.pdf.numPages
    saveTimer.current = window.setTimeout(() => void saveProgress(doc.id, next, total), SAVE_PAGE_DELAY_MS)
  }

  // Lần đầu mở: ghi tổng số trang (để hiện % tiến độ)
  useEffect(() => {
    // + khi mở bằng ?page= : ghi trang vừa nhảy tới làm trang đọc gần nhất
    if (pdf.status === 'ready' && (doc.totalPages !== pdf.pdf.numPages || page !== doc.lastPage)) {
      void saveProgress(doc.id, Math.min(page, pdf.pdf.numPages), pdf.pdf.numPages)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- cố ý chỉ chạy MỘT lần khi PDF vừa mở xong
  }, [pdf.status])

  if (data.isError || pdf.status === 'error') {
    return <p className="p-6 text-sm text-destructive">Không mở được tài liệu: {pdf.status === 'error' ? pdf.message : 'lỗi đọc dữ liệu'}</p>
  }
  if (pdf.status !== 'ready') return <p className="p-6 text-sm text-muted-foreground">Đang mở {doc.name}…</p>
  const shownPage = Math.min(page, pdf.pdf.numPages)
  const cardCount = cards.data?.length ?? 0
  return (
    <div className="relative h-full">
      <PdfViewer pdf={pdf.pdf} page={shownPage} onPageChange={changePage} />
      <div className="pointer-events-none absolute bottom-3 right-4 flex flex-col items-end gap-2">
        {toast && (
          <p role="status" className="toast rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background">
            {toast}
          </p>
        )}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()} // giữ nguyên vùng chữ đang bôi đen
            onClick={() => setMistakeDraft((window.getSelection()?.toString() ?? '').trim())}
            title="Ghi lỗi sai gắn sẵn trang bài giảng hiện tại"
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs shadow-soft hover:border-destructive/60"
          >
            <TriangleAlert className="size-3.5 text-destructive" aria-hidden /> Ghi lỗi sai · tr.{shownPage}
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()} // giữ nguyên vùng chữ đang bôi đen
            onClick={capture.open}
            title="Bôi đen chữ trên PDF rồi bấm Alt+N để tạo thẻ ôn tập"
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs shadow-soft hover:border-primary/60"
          >
            <Layers className="size-3.5 text-primary" aria-hidden /> Tạo thẻ
            <kbd className="rounded bg-secondary px-1 text-[10px] text-muted-foreground">Alt+N</kbd>
            {cardCount > 0 && <span className="text-muted-foreground">· {cardCount} thẻ</span>}
          </button>
        </div>
      </div>
      {capture.draft && (
        <QuickCaptureDialog
          draft={capture.draft}
          docId={doc.id}
          docName={doc.name}
          page={shownPage}
          subjectId={doc.subjectId}
          onClose={(created) => {
            capture.close()
            if (created) setToast(`Đã tạo thẻ từ trang ${shownPage}`)
          }}
        />
      )}
      {mistakeDraft !== null && (
        <MistakeFormDialog
          mistake={null}
          defaultSubjectId={doc.subjectId}
          defaultSourceDocId={doc.id}
          defaultSourcePage={shownPage}
          defaultProblemMd={mistakeDraft}
          onClose={(created) => {
            setMistakeDraft(null)
            if (created) setToast(`Đã lưu lỗi sai gắn trang ${shownPage}`)
          }}
        />
      )}
    </div>
  )
}

/** Tài liệu không phải PDF: trình xem chung; ghi "mở gần đây" để lần sau Reader tự mở lại. */
function FilePane({ doc }: { doc: LocalDocument }) {
  const data = useDocumentData(doc.id)
  const queryClient = useQueryClient()
  const store = useDocumentStore()
  useEffect(() => {
    void store
      .markOpened(doc.id)
      .then(() => queryClient.invalidateQueries({ queryKey: ['device', 'documents'] }))
  }, [doc.id, queryClient, store])
  const file = useMemo(() => (data.data ? { name: doc.fileName, mime: doc.mimeType ?? '', data: data.data } : null), [data.data, doc.fileName, doc.mimeType])
  if (data.isError) return <p className="p-6 text-sm text-destructive">Không mở được tài liệu: lỗi đọc dữ liệu</p>
  const loading = <p className="p-6 text-sm text-muted-foreground">Đang mở {doc.name}…</p>
  if (!file) return loading
  return (
    <Suspense fallback={loading}>
      <FileViewer file={file} />
    </Suspense>
  )
}

function EmptyPdf({ hasDocs }: { hasDocs: boolean }) {
  return (
    <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
      <div className="max-w-sm">
        <BookOpenText className="mx-auto size-10 text-primary/70" aria-hidden />
        <p className="mt-3 font-medium text-foreground">{hasDocs ? 'Chọn một tài liệu ở thanh trên' : 'Chưa có tài liệu nào'}</p>
        <p className="mt-1">
          Bấm <strong>Thêm file</strong> (hoặc kéo thả) để mở giáo trình PDF, slide PowerPoint, file Word/Excel, ảnh, code...
          File được lưu ngay trên máy này — mở lại không cần mạng, PDF tự nhớ trang đang đọc.
        </p>
      </div>
    </div>
  )
}
