/** Ảnh, âm thanh, video: tạo Object URL từ dữ liệu trên máy (không gửi đi đâu), thu hồi khi đóng. */
import { useEffect, useState } from 'react'
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { cn } from '@/lib/cn'

export function useObjectUrl(data: BlobPart, mime: string): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([data], { type: mime }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [data, mime])
  return url
}

const btn = 'press-icon grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30'
const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]

export function ImageView({ data, mime, name }: { data: ArrayBuffer; mime: string; name: string }) {
  const url = useObjectUrl(data, mime)
  // null = vừa khung; số = tỉ lệ so với kích thước thật
  const [zoom, setZoom] = useState<number | null>(null)
  const step = (dir: 1 | -1) => {
    const current = zoom ?? 1
    const next = dir > 0 ? ZOOMS.find((z) => z > current) : [...ZOOMS].reverse().find((z) => z < current)
    setZoom(next ?? current)
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-end gap-1 border-b border-border px-2 py-1">
        <span className="mr-auto pl-2 text-sm tabular-nums text-muted-foreground">{zoom === null ? 'Vừa khung' : `${Math.round(zoom * 100)}%`}</span>
        <button type="button" className={btn} onClick={() => step(-1)} aria-label="Thu nhỏ">
          <ZoomOut className="size-5" aria-hidden />
        </button>
        <button type="button" className={btn} onClick={() => step(1)} aria-label="Phóng to">
          <ZoomIn className="size-5" aria-hidden />
        </button>
        <button type="button" className={btn} onClick={() => setZoom(null)} aria-label="Vừa khung">
          <Maximize className="size-5" aria-hidden />
        </button>
      </div>
      {/* Nền ô caro để thấy được ảnh nền trong suốt */}
      <div className="checkerboard min-h-0 flex-1 overflow-auto p-3">
        {url && (
          // SVG hiển thị qua <img> nên script bên trong (nếu có) KHÔNG chạy
          <img
            src={url}
            alt={name}
            className={cn('mx-auto block', zoom === null && 'max-h-full max-w-full object-contain')}
            style={zoom === null ? undefined : { width: 'auto', transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          />
        )}
      </div>
    </div>
  )
}

export function MediaView({ data, mime, kind, name }: { data: ArrayBuffer; mime: string; kind: 'audio' | 'video'; name: string }) {
  const url = useObjectUrl(data, mime)
  const [error, setError] = useState(false)
  if (!url) return null
  return (
    <div className="grid h-full place-items-center p-4">
      {kind === 'video' ? (
        <video src={url} controls className="max-h-full w-full rounded-md bg-black" onError={() => setError(true)} aria-label={name} />
      ) : (
        <audio src={url} controls className="w-full max-w-md" onError={() => setError(true)} aria-label={name} />
      )}
      {error && <p className="text-sm text-destructive">Trình duyệt không phát được định dạng này ({mime}).</p>}
    </div>
  )
}
