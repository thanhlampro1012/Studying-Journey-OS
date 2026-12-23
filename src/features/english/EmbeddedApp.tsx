/**
 * Nhúng một web app khác (LinhLamEnglish, Phòng luyện IELTS) bằng iframe.
 * - `sandbox` chỉ mở đúng quyền app cần: script, localStorage (same-origin), form, popup đăng nhập Google,
 *   hộp thoại alert/confirm, tải file sao lưu. KHÔNG cấp `allow-top-navigation` -> app nhúng không thể
 *   tự điều hướng cả trang StudyOS đi nơi khác.
 * - `allow` chỉ cấp micro / autoplay / clipboard cho đúng iframe này.
 * - Lần đầu mở tab mới tạo iframe (không tải trang nặng khi chưa cần); đổi tab thì chỉ ẩn để giữ nguyên bài đang làm.
 */
import { useState, type Ref } from 'react'
import { ExternalLink, LoaderCircle } from 'lucide-react'

interface Props {
  src: string
  title: string
  /** React 19: ref là prop thường, không cần forwardRef. */
  ref?: Ref<HTMLIFrameElement>
}

export function EmbeddedApp({ src, title, ref }: Props) {
  const [loaded, setLoaded] = useState(false)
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
        ref={ref}
        src={src}
        title={title}
        onLoad={() => setLoaded(true)}
        // oxlint-disable-next-line react/iframe-missing-sandbox -- app nhúng là app của chính mình, cần cả script lẫn localStorage cùng origin; sandbox giữ lại để chặn điều hướng trang cha
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"
        allow="microphone; autoplay; clipboard-read; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
        className="min-h-0 w-full flex-1 border-0 bg-background"
      />
    </div>
  )
}
