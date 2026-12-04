/**
 * Bảng nháp trượt ra từ cạnh phải (Alt + D) — nháp đồ thị, cây, chia mạng con ngay trên màn hình.
 * Nằm ở AppShell (ngoài Router) nên chuyển trang vẫn giữ nguyên; không đụng tới Focus Dock.
 *
 * Hiệu năng: khi đang kéo chuột, nét nháp giữ trong ref và vẽ lại bằng requestAnimationFrame —
 * không setState mỗi pointermove (tránh re-render React hàng trăm lần/giây).
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Circle, Copy, Download, Eraser, Minus, MoveUpRight, Pencil, Redo2, Trash2, Undo2, X, type LucideIcon } from 'lucide-react'
import { useThemeStore } from '@/app/theme/themeStore'
import { cn } from '@/lib/cn'
import { appendPoint, arrowHead, eraseAt, nodeRadius, samplesBetween, type Ink, type Point, type Stroke, type Tool } from './lib/sketch'
import { useScratchpadStore } from './scratchpadStore'

const TOOLS: { tool: Tool; label: string; key: string; icon: LucideIcon }[] = [
  { tool: 'pen', label: 'Bút', key: 'P', icon: Pencil },
  { tool: 'line', label: 'Đường thẳng', key: 'L', icon: Minus },
  { tool: 'arrow', label: 'Mũi tên', key: 'A', icon: MoveUpRight },
  { tool: 'node', label: 'Nút đồ thị', key: 'O', icon: Circle },
  { tool: 'eraser', label: 'Tẩy (xóa cả nét)', key: 'E', icon: Eraser },
]
const INKS: { ink: Ink; label: string; cssVar: string }[] = [
  { ink: 'ink', label: 'Màu chữ', cssVar: '--foreground' },
  { ink: 'accent', label: 'Xanh', cssVar: '--primary' },
  { ink: 'danger', label: 'Đỏ', cssVar: '--destructive' },
  { ink: 'success', label: 'Lục', cssVar: '--success' },
]
const ERASER_TOL = 8

type Palette = Record<Ink, string> & { bg: string }
function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim() || '#888'
  return { ink: v('--foreground'), accent: v('--primary'), danger: v('--destructive'), success: v('--success'), bg: v('--card') }
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, color: string) {
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = s.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const [first, ...rest] = s.points
  if (!first) return
  ctx.beginPath()
  if (s.shape === 'node') {
    ctx.arc(first[0], first[1], Math.max(2, nodeRadius(s)), 0, Math.PI * 2)
    ctx.stroke()
    return
  }
  ctx.moveTo(first[0], first[1])
  if (rest.length === 0) ctx.lineTo(first[0] + 0.01, first[1]) // chấm một điểm
  for (const p of rest) ctx.lineTo(p[0], p[1])
  ctx.stroke()
  const last = s.points[s.points.length - 1]
  if (s.shape === 'arrow' && last && s.points.length >= 2) {
    const [a, b] = arrowHead(first, last, 8 + s.width * 2)
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(last[0], last[1])
    ctx.lineTo(b[0], b[1])
    ctx.stroke()
  }
}

/** Vẽ mọi nét. Tọa độ nét tính theo px CSS -> nhân `dpr` (= số pixel thật trên 1 px CSS). */
function paint(canvas: HTMLCanvasElement, strokes: readonly Stroke[], palette: Palette, dpr: number, withBackground = false) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (withBackground) {
    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  for (const s of strokes) drawStroke(ctx, s, palette[s.ink])
}

let idSeq = 0
const newId = () => `st_${Date.now().toString(36)}_${(idSeq++).toString(36)}`

export function ScratchpadDrawer() {
  const s = useScratchpadStore()
  const theme = useThemeStore((t) => t.resolved)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const draft = useRef<Stroke | null>(null)
  const erasing = useRef<Stroke[] | null>(null)
  const lastErase = useRef<Point | null>(null)
  const frame = useRef(0)
  const [status, setStatus] = useState<string | null>(null)

  const redraw = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      const base = erasing.current ?? useScratchpadStore.getState().strokes
      paint(canvas, draft.current ? [...base, draft.current] : base, readPalette(), canvas.width / Math.max(1, canvas.clientWidth))
    })
  }, [])

  // Kích thước canvas theo khung (x devicePixelRatio để nét sắc trên màn hình HiDPI)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!s.open || !canvas) return
    const ro = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      redraw()
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [s.open, redraw])

  useEffect(redraw, [s.strokes, theme, redraw])

  // Alt + D mở/đóng ở mọi trang; các phím khác chỉ khi bảng nháp đang mở và không gõ trong ô nhập
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useScratchpadStore.getState()
      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        st.toggle()
        return
      }
      if (!st.open) return
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (e.key === 'Escape') st.close()
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) st.redo()
        else st.undo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        st.redo()
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = TOOLS.find((x) => x.key === e.key.toUpperCase())
        if (t) st.setTool(t.tool)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!s.open) return null

  const pos = (e: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect()
    return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10]
  }

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = pos(e)
    if (s.tool === 'eraser') {
      erasing.current = eraseAt(s.strokes, p, ERASER_TOL)
      lastErase.current = p
    } else {
      const width = e.pointerType === 'pen' ? 1.5 + e.pressure * 3 : 2.5
      draft.current = { id: newId(), shape: s.tool, ink: s.ink, width, points: s.tool === 'pen' ? [p] : [p, p] }
    }
    redraw()
  }

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = pos(e)
    if (erasing.current) {
      // xét cả đoạn chuột vừa quét qua, không chỉ điểm cuối
      for (const q of samplesBetween(lastErase.current ?? p, p, ERASER_TOL / 2)) erasing.current = eraseAt(erasing.current, q, ERASER_TOL)
      lastErase.current = p
    }
    else if (draft.current) {
      const d = draft.current
      draft.current = { ...d, points: d.shape === 'pen' ? appendPoint(d.points, p) : [d.points[0] as Point, p] }
    } else return
    redraw()
  }

  const onUp = () => {
    if (erasing.current) {
      const next = erasing.current
      erasing.current = null
      // Không xóa nét nào -> giữ nguyên mảng cũ, store tự bỏ qua (không thêm bước hoàn tác thừa)
      s.commit(next.length === s.strokes.length ? s.strokes : next)
    } else if (draft.current) {
      s.commit([...s.strokes, draft.current])
      draft.current = null
    }
    redraw()
  }

  const exportBlob = () =>
    new Promise<Blob>((resolve, reject) => {
      const src = canvasRef.current
      if (!src) return reject(new Error('Chưa có bảng nháp'))
      const out = document.createElement('canvas')
      out.width = src.width
      out.height = src.height
      paint(out, s.strokes, readPalette(), src.width / Math.max(1, src.clientWidth), true)
      out.toBlob((b) => (b ? resolve(b) : reject(new Error('Không tạo được ảnh'))), 'image/png')
    })

  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportBlob() })])
      setStatus('Đã chép ảnh — dán vào ghi chú, Discord…')
    } catch {
      setStatus('Trình duyệt không cho chép ảnh — dùng "Tải PNG".')
    }
  }
  const download = async () => {
    try {
      const url = URL.createObjectURL(await exportBlob())
      Object.assign(document.createElement('a'), { href: url, download: `studyos-bang-nhap-${Date.now()}.png` }).click()
      URL.revokeObjectURL(url)
      setStatus('Đã tải ảnh bảng nháp')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Không tạo được ảnh')
    }
  }

  const iconBtn = 'press-icon grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40'

  return (
    <aside
      aria-label="Bảng nháp"
      className="fixed bottom-14 right-0 top-0 z-40 flex w-[min(30rem,100vw)] flex-col border-l border-border bg-card shadow-soft animate-drawer-in print:hidden"
    >
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        <p className="flex-1 text-sm font-semibold">
          Bảng nháp <kbd className="ml-1 rounded border border-border px-1 font-mono text-[10px] font-normal text-muted-foreground">Alt D</kbd>
        </p>
        <button type="button" onClick={s.close} className={iconBtn} aria-label="Đóng bảng nháp">
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
        <div role="radiogroup" aria-label="Công cụ" className="flex gap-0.5">
          {TOOLS.map(({ tool, label, key, icon: Icon }) => (
            <button
              key={tool}
              type="button"
              role="radio"
              aria-checked={s.tool === tool}
              aria-label={label}
              title={`${label} (${key})`}
              onClick={() => s.setTool(tool)}
              className={cn(iconBtn, s.tool === tool && 'bg-secondary text-foreground')}
            >
              <Icon className="size-4" aria-hidden />
            </button>
          ))}
        </div>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <div role="radiogroup" aria-label="Màu" className="flex gap-1">
          {INKS.map(({ ink, label, cssVar }) => (
            <button
              key={ink}
              type="button"
              role="radio"
              aria-checked={s.ink === ink}
              aria-label={label}
              title={label}
              onClick={() => s.setInk(ink)}
              className={cn('press-icon size-5 rounded-full border-2', s.ink === ink ? 'border-foreground' : 'border-transparent')}
              style={{ backgroundColor: `var(${cssVar})` }}
            />
          ))}
        </div>
        <span className="ml-auto flex gap-0.5">
          <button type="button" onClick={s.undo} disabled={!s.past.length} className={iconBtn} aria-label="Hoàn tác" title="Hoàn tác (Ctrl+Z)">
            <Undo2 className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={s.redo} disabled={!s.future.length} className={iconBtn} aria-label="Làm lại" title="Làm lại (Ctrl+Y)">
            <Redo2 className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={s.clear} disabled={!s.strokes.length} className={iconBtn} aria-label="Xóa hết" title="Xóa hết (hoàn tác được)">
            <Trash2 className="size-4" aria-hidden />
          </button>
        </span>
      </div>

      <canvas
        ref={canvasRef}
        aria-label="Vùng vẽ"
        className={cn('scratch-grid min-h-0 w-full flex-1 touch-none', s.tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair')}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />

      <footer className="flex items-center gap-2 border-t border-border px-3 py-2">
        <p role="status" className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {status ?? `${s.strokes.length} nét · tự lưu trên máy này`}
        </p>
        <button type="button" onClick={() => void copy()} disabled={!s.strokes.length} className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary disabled:opacity-40">
          <Copy className="size-3.5" aria-hidden /> Chép ảnh
        </button>
        <button type="button" onClick={() => void download()} disabled={!s.strokes.length} className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary disabled:opacity-40">
          <Download className="size-3.5" aria-hidden /> Tải PNG
        </button>
      </footer>
    </aside>
  )
}
