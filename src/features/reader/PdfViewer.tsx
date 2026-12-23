/**
 * Hiển thị 1 trang PDF: canvas (hình) + text layer trong suốt (để bôi đen/copy chữ, phục vụ
 * Quick Capture Alt+N). Tự vừa chiều ngang khung, nét trên màn hình HiDPI (devicePixelRatio).
 */
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { TextLayer, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import { clampPage } from './lib/pdfFile'

interface Props {
  pdf: PDFDocumentProxy
  page: number
  onPageChange: (page: number) => void
}

const ZOOM_STEPS = [0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5]
const btn = 'press-icon grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30'

export function PdfViewer({ pdf, page, onPageChange }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [pageInput, setPageInput] = useState(String(page))
  const total = pdf.numPages
  const go = (target: number) => onPageChange(clampPage(target, total))

  useEffect(() => setPageInput(String(page)), [page])

  // Theo dõi bề rộng khung để "fit width" khi kéo cửa sổ / đổi bố cục
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry?.contentRect.width ?? 0)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (width === 0) return
    let renderTask: RenderTask | null = null
    let textLayer: TextLayer | null = null
    let cancelled = false

    void (async () => {
      const pdfPage = await pdf.getPage(page)
      if (cancelled) return
      const base = pdfPage.getViewport({ scale: 1 })
      const viewport = pdfPage.getViewport({ scale: ((width - 32) / base.width) * zoom })
      const canvas = canvasRef.current
      const container = pageRef.current
      const textDiv = textRef.current
      if (!canvas || !container || !textDiv) return

      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(viewport.width * dpr)
      canvas.height = Math.floor(viewport.height * dpr)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      container.style.setProperty('--scale-factor', String(viewport.scale))

      renderTask = pdfPage.render({
        canvas,
        viewport,
        transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
      })
      textDiv.replaceChildren()
      textLayer = new TextLayer({ textContentSource: pdfPage.streamTextContent(), container: textDiv, viewport })
      await Promise.all([renderTask.promise, textLayer.render()]).catch((error: unknown) => {
        // Đổi trang nhanh sẽ hủy lượt render cũ -> bỏ qua lỗi hủy
        if (!(error instanceof Error && error.name === 'RenderingCancelledException')) throw error
      })
    })()

    return () => {
      cancelled = true
      renderTask?.cancel()
      textLayer?.cancel()
    }
  }, [pdf, page, width, zoom])

  // Lật trang bằng phím khi không gõ trong ô nhập
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1)
      else return
      e.preventDefault()
      scrollRef.current?.scrollTo({ top: 0 })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const zoomIndex = ZOOM_STEPS.indexOf(zoom)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-1 border-b border-border bg-card px-2 py-0.5">
        <button type="button" className={btn} onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Trang trước">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            go(Number(pageInput))
          }}
          className="flex items-center gap-1 text-sm"
        >
          <input
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={() => go(Number(pageInput))}
            inputMode="numeric"
            aria-label="Số trang"
            className="h-9 w-12 rounded-md border border-edge bg-background text-center text-base tabular-nums"
          />
          <span className="whitespace-nowrap text-muted-foreground">trên {total}</span>
        </form>
        <button type="button" className={btn} onClick={() => go(page + 1)} disabled={page >= total} aria-label="Trang sau">
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" className={btn} onClick={() => setZoom(ZOOM_STEPS[zoomIndex - 1] ?? zoom)} disabled={zoomIndex <= 0} aria-label="Thu nhỏ">
            <ZoomOut className="size-5" aria-hidden />
          </button>
          <span className="w-11 text-center text-sm tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
          <button type="button" className={btn} onClick={() => setZoom(ZOOM_STEPS[zoomIndex + 1] ?? zoom)} disabled={zoomIndex >= ZOOM_STEPS.length - 1} aria-label="Phóng to">
            <ZoomIn className="size-5" aria-hidden />
          </button>
          <button type="button" className={btn} onClick={() => setZoom(1)} aria-label="Vừa chiều ngang">
            <Maximize className="size-5" aria-hidden />
          </button>
        </div>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto bg-secondary p-4">
        <div ref={pageRef} className="pdf-page relative mx-auto w-fit shadow-sheet">
          <canvas ref={canvasRef} className="block bg-white" />
          <div ref={textRef} className="textLayer" />
        </div>
      </div>
    </div>
  )
}
