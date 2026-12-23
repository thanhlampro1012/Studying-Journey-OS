/**
 * Xem trước + tải ảnh "Tổng kết tuần" (PNG). Chọn tuần (này / trước) và nền (Tối / Sáng);
 * mỗi lần đổi là vẽ lại Canvas — vài ms nên không cần Web Worker.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Download, X } from 'lucide-react'
import { useThemeStore } from '@/app/theme/themeStore'
import { cn } from '@/lib/cn'
import { WRAPUP_SIZE, renderWrapup, type WrapupTheme } from './lib/drawWrapup'
import { buildWrapupCard, wrapupFileName, type WrapupInput } from './lib/wrapupCard'

export function WrapupDialog({ input, onClose }: { input: WrapupInput; onClose: () => void }) {
  const resolved = useThemeStore((s) => s.resolved)
  const [theme, setTheme] = useState<WrapupTheme>(resolved)
  const [weekOffset, setWeekOffset] = useState<0 | -1>(0)
  const [status, setStatus] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const card = useMemo(() => buildWrapupCard(input, new Date(), weekOffset), [input, weekOffset])

  useEffect(() => {
    let cancelled = false
    // Đợi font hệ thống sẵn sàng, nếu không lần vẽ đầu có thể dùng font dự phòng
    void document.fonts.ready.then(() => {
      if (!cancelled && canvasRef.current) renderWrapup(canvasRef.current, card, theme)
    })
    return () => {
      cancelled = true
    }
  }, [card, theme])

  // Lưu ý: canvas.toBlob() trả về undefined (kết quả đến qua callback) -> không dùng `??` để bắt lỗi
  const toBlob = () =>
    new Promise<Blob>((resolve, reject) => {
      const canvas = canvasRef.current
      if (!canvas) return reject(new Error('Chưa vẽ xong'))
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không tạo được ảnh'))), 'image/png')
    })

  const download = async () => {
    try {
      const url = URL.createObjectURL(await toBlob())
      Object.assign(document.createElement('a'), { href: url, download: wrapupFileName(card) }).click()
      URL.revokeObjectURL(url)
      setStatus(`Đã tải ${wrapupFileName(card)}`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Không tạo được ảnh')
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob() })])
      setStatus('Đã chép ảnh — dán thẳng vào Messenger, Discord, LinkedIn…')
    } catch {
      setStatus('Trình duyệt không cho chép ảnh — hãy dùng "Tải PNG".')
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wrapup-title"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-3xl space-y-4 rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <header className="flex items-center gap-3">
          <h2 id="wrapup-title" className="flex-1 text-base font-semibold">
            Ảnh tổng kết tuần
          </h2>
          <button type="button" onClick={onClose} className="press-icon rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Đóng" autoFocus>
            <X className="size-4" aria-hidden />
          </button>
        </header>

        <div className="flex flex-wrap gap-3 text-xs">
          <Segmented
            label="Tuần"
            value={weekOffset}
            options={[
              { value: 0, label: 'Tuần này' },
              { value: -1, label: 'Tuần trước' },
            ]}
            onChange={setWeekOffset}
          />
          <Segmented
            label="Nền"
            value={theme}
            options={[
              { value: 'dark', label: 'Tối' },
              { value: 'light', label: 'Sáng' },
            ]}
            onChange={setTheme}
          />
        </div>

        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Tổng kết tuần ${card.rangeLabel}`}
          className="block h-auto w-full rounded-lg border border-border"
          style={{ aspectRatio: `${WRAPUP_SIZE.width} / ${WRAPUP_SIZE.height}` }}
        />

        <footer className="flex flex-wrap items-center gap-2">
          <p role="status" className="flex-1 text-xs text-muted-foreground">
            {status ?? `${WRAPUP_SIZE.width}×${WRAPUP_SIZE.height}, nét gấp 2 — vừa khung bài đăng mạng xã hội.`}
          </p>
          <button type="button" onClick={() => void copy()} className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary">
            <Copy className="size-4" aria-hidden /> Chép ảnh
          </button>
          <button
            type="button"
            onClick={() => void download()}
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Download className="size-4" aria-hidden /> Tải PNG
          </button>
        </footer>
      </div>
    </div>
  )
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md border border-border p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn('rounded px-2.5 py-1', o.value === value ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
