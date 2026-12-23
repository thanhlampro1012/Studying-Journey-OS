/**
 * Trình phát YouTube nổi ở góc phải, nằm trong AppShell NGOÀI <Outlet/> -> chuyển trang nhạc không tắt.
 *
 * - `src` chỉ dựng MỘT lần khi mở (đổi src = tải lại video); bật / tắt / âm lượng gửi lệnh postMessage.
 * - Chỉ nhận tin nhắn từ đúng origin youtube-nocookie VÀ đúng iframe này, parse an toàn (dữ liệu ngoài).
 * - Video phải hiện (không giấu iframe) — đúng điều khoản YouTube; "thu gọn" chỉ làm khung nhỏ lại.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { activeYouTube, useFocusStore } from './focusStore'
import {
  LISTENING_MESSAGE,
  YOUTUBE_ORIGIN,
  embedUrl,
  parsePlayerMessage,
  playerCommand,
  playerErrorText,
  toYouTubeVolume,
  type YouTubeItem,
} from './lib/youtube'

/** Gửi lệnh CHỈ tới origin YouTube (không bao giờ dùng '*'). */
const send = (frame: RefObject<HTMLIFrameElement | null>, message: string) =>
  frame.current?.contentWindow?.postMessage(message, YOUTUBE_ORIGIN)

const iconButton = 'press-icon grid size-10 place-items-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground'

export function YouTubePlayer() {
  const shown = useFocusStore((s) => s.youtubeShown && s.audioSource === 'youtube')
  const item = useFocusStore(activeYouTube)
  if (!shown || !item) return null
  // key = id -> đổi bài thì dựng iframe mới với src mới
  return <PlayerFrame key={item.id} item={item} />
}

function PlayerFrame({ item }: { item: YouTubeItem }) {
  const audioOn = useFocusStore((s) => s.audioOn)
  const volume = useFocusStore((s) => s.masterVolume)
  const close = useFocusStore((s) => s.closeYouTube)
  const frame = useRef<HTMLIFrameElement>(null)
  const ready = useRef(false)
  const latest = useRef({ audioOn, volume })
  const [src] = useState(() => embedUrl(item, window.location.origin, audioOn))
  const [error, setError] = useState<string | null>(null)
  // Điện thoại: mở sẵn ở dạng thu gọn để không che nội dung
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 639px)').matches)

  useEffect(() => {
    latest.current = { audioOn, volume }
  })

  useEffect(() => {
    const post = (message: string) => send(frame, message)
    const sync = () => {
      post(playerCommand('setVolume', [toYouTubeVolume(latest.current.volume)]))
      post(playerCommand(latest.current.audioOn ? 'playVideo' : 'pauseVideo'))
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YOUTUBE_ORIGIN || e.source !== frame.current?.contentWindow) return
      const event = parsePlayerMessage(e.data)
      if (event?.kind === 'ready') {
        ready.current = true
        sync()
      } else if (event?.kind === 'error') {
        setError(playerErrorText(event.code))
      }
    }
    window.addEventListener('message', onMessage)
    // Player cần vài trăm ms mới nghe lệnh -> nhắc "listening" vài lần cho tới khi nó báo onReady
    let tries = 0
    const timer = window.setInterval(() => {
      if (ready.current || ++tries > 20) window.clearInterval(timer)
      else post(LISTENING_MESSAGE)
    }, 500)
    return () => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (ready.current) send(frame, playerCommand(audioOn ? 'playVideo' : 'pauseVideo'))
  }, [audioOn])

  useEffect(() => {
    if (ready.current) send(frame, playerCommand('setVolume', [toYouTubeVolume(volume)]))
  }, [volume])

  return (
    <aside
      aria-label="Trình phát YouTube"
      className={cn(
        'fixed bottom-[4.25rem] right-3 z-30 overflow-hidden rounded-md border border-border bg-card shadow-soft print:hidden',
        compact ? 'w-56' : 'w-[min(20rem,calc(100vw-1.5rem))]',
      )}
    >
      <div className="flex items-center pl-3">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold" title={item.title}>
          {item.title}
        </p>
        <button type="button" className={iconButton} onClick={() => setCompact(!compact)} aria-label={compact ? 'Phóng to trình phát' : 'Thu gọn trình phát'}>
          {compact ? <ChevronUp className="size-5" aria-hidden /> : <ChevronDown className="size-5" aria-hidden />}
        </button>
        <button type="button" className={iconButton} onClick={close} aria-label="Đóng trình phát YouTube">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <iframe
        ref={frame}
        src={src}
        title={`YouTube: ${item.title}`}
        className="aspect-video w-full border-0 bg-black"
        allow="autoplay; encrypted-media; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        // oxlint-disable-next-line react/iframe-missing-sandbox -- nội dung KHÁC origin (youtube-nocookie) nên allow-same-origin không cho nó chạm vào app; player cần cả hai để chạy, sandbox vẫn chặn điều hướng trang cha
        sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
        onLoad={() => send(frame, LISTENING_MESSAGE)}
      />
      {error && (
        <p role="alert" className="px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </aside>
  )
}
