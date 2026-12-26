/**
 * Nhúng một web app khác (LinhLamEnglish, Phòng luyện IELTS) bằng iframe có hardening:
 * - Xác thực `src` chỉ chấp nhận https hoặc localhost.
 * - `sandbox` tính động qua `buildIframeSandbox`: chặn điều hướng trang cha, bỏ `allow-popups-to-escape-sandbox`
 *   và `allow-modals`, và không ghép `allow-scripts` + `allow-same-origin` khi cùng origin với StudyOS.
 * - Khi tải xong, gửi yêu cầu đồng bộ thống kê qua `postMessage` tới ĐÚNG `targetOrigin` (không dùng '*').
 */
import { useRef, useState, type Ref } from 'react'
import { ExternalLink, LoaderCircle } from 'lucide-react'
import { LINHLAM_REQUEST_TYPE, buildIframeSandbox, embedOrigin } from './lib/linhlamStats'

interface Props {
  src: string
  title: string
  /** React 19: ref là prop thường, không cần forwardRef. */
  ref?: Ref<HTMLIFrameElement>
}

export function EmbeddedApp({ src, title, ref }: Props) {
  const [loaded, setLoaded] = useState(false)
  const localRef = useRef<HTMLIFrameElement | null>(null)
  const targetOrigin = embedOrigin(src)
  const parentOrigin = typeof window !== 'undefined' ? window.location.origin : ''
  const sandbox = targetOrigin ? buildIframeSandbox(src, parentOrigin) : 'allow-scripts'

  const assignRef = (node: HTMLIFrameElement | null) => {
    localRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref && 'current' in ref) ref.current = node
  }

  const handleLoad = () => {
    setLoaded(true)
    if (!targetOrigin) return
    try {
      localRef.current?.contentWindow?.postMessage({ type: LINHLAM_REQUEST_TYPE }, targetOrigin)
    } catch {
      // Bỏ qua nếu iframe chưa hỗ trợ cầu postMessage (fallback chỉ-đọc vẫn hoạt động)
    }
  }

  if (!targetOrigin) {
    return (
      <div className="grid flex-1 place-items-center p-6 text-sm text-destructive" role="alert">
        Địa chỉ ứng dụng nhúng không hợp lệ hoặc không an toàn.
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-end gap-2 border-b border-border px-4 py-1.5 text-xs text-muted-foreground">
        <span className="mr-auto truncate">{title}</span>
        <a href={src} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded px-2 py-1 hover:bg-secondary hover:text-foreground">
          Mở tab riêng <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      {!loaded && (
        <p className="absolute inset-x-0 top-1/3 flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle className="size-4 animate-spin" aria-hidden /> Đang tải {title}…
        </p>
      )}
      <iframe
        ref={assignRef}
        src={src}
        title={title}
        onLoad={handleLoad}
        sandbox={sandbox}
        allow="microphone; autoplay; clipboard-read; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
        className="min-h-0 w-full flex-1 border-0 bg-background"
      />
    </div>
  )
}
