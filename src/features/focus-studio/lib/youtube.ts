/**
 * Nhạc YouTube cho Focus Studio — logic thuần (test được trong Node), không cần API key:
 * - đọc link người dùng dán (watch, youtu.be, shorts, live, embed, playlist, music.youtube.com) hoặc ID trần;
 * - dựng link nhúng `youtube-nocookie.com` (chế độ hạn chế cookie) có bật điều khiển qua postMessage;
 * - lệnh điều khiển (play / pause / volume) theo giao thức postMessage của YouTube IFrame Player.
 *
 * TẠI SAO không tải thư viện IFrame API: chỉ cần 3 lệnh, gửi thẳng bằng postMessage là đủ và không thêm script lạ.
 */
import { z } from 'zod'

export const VIDEO_ID = /^[\w-]{11}$/
export const LIST_ID = /^[\w-]{10,64}$/
export const YOUTUBE_ORIGIN = 'https://www.youtube-nocookie.com'
export const MAX_YOUTUBE_ITEMS = 30

export const YouTubeItemSchema = z
  .object({
    id: z.string().min(1).max(64),
    title: z.string().trim().min(1).max(80),
    videoId: z.string().regex(VIDEO_ID).nullable(),
    listId: z.string().regex(LIST_ID).nullable(),
  })
  .refine((v) => v.videoId !== null || v.listId !== null, 'Cần video hoặc playlist')
export type YouTubeItem = z.infer<typeof YouTubeItemSchema>

export interface ParsedYouTube {
  videoId: string | null
  listId: string | null
}

const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'])

/** Link / ID -> video và/hoặc playlist; null nếu không phải YouTube hợp lệ. */
export function parseYouTubeInput(raw: string): ParsedYouTube | null {
  const text = raw.trim()
  if (!text) return null
  if (VIDEO_ID.test(text)) return { videoId: text, listId: null }
  // ID playlist trần: PL..., OLAK5uy_..., RD..., UU..., FL... (dài hơn ID video)
  if (/^(PL|OL|RD|UU|FL|LL)[\w-]{8,62}$/.test(text)) return { videoId: null, listId: text }

  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.toLowerCase()
  const listParam = url.searchParams.get('list')
  const listId = listParam && LIST_ID.test(listParam) ? listParam : null

  let videoId: string | null = null
  if (host === 'youtu.be') {
    videoId = url.pathname.split('/')[1] ?? null
  } else if (HOSTS.has(host)) {
    const [first, second] = url.pathname.split('/').filter(Boolean)
    if (first === 'watch') videoId = url.searchParams.get('v')
    else if (first && ['shorts', 'live', 'embed', 'v'].includes(first) && second !== 'videoseries') videoId = second ?? null
    else if (first !== 'playlist') return null
  } else {
    return null
  }
  if (videoId !== null && !VIDEO_ID.test(videoId)) videoId = null
  return videoId || listId ? { videoId, listId } : null
}

/** Tên mặc định khi người dùng không đặt. */
export function defaultTitle(p: ParsedYouTube): string {
  return p.listId ? `Playlist ${p.listId.slice(0, 8)}…` : `Video ${p.videoId ?? ''}`
}

/**
 * Link nhúng. `origin` = origin của app (YouTube chỉ nhận lệnh postMessage từ đúng origin này).
 * Video lẻ: `loop=1` chỉ chạy khi có `playlist=<chính video đó>`.
 */
export function embedUrl(item: Pick<YouTubeItem, 'videoId' | 'listId'>, origin: string, autoplay: boolean): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    origin,
    autoplay: autoplay ? '1' : '0',
    rel: '0',
    playsinline: '1',
  })
  let path: string
  if (item.listId) {
    params.set('list', item.listId)
    path = item.videoId ? item.videoId : 'videoseries'
  } else {
    path = item.videoId ?? ''
    params.set('loop', '1')
    params.set('playlist', path)
  }
  return `${YOUTUBE_ORIGIN}/embed/${path}?${params.toString()}`
}

/** Lệnh gửi vào iframe (giao thức "widget" của YouTube). */
export function playerCommand(func: 'playVideo' | 'pauseVideo' | 'setVolume' | 'unMute', args: unknown[] = []): string {
  return JSON.stringify({ event: 'command', func, args, channel: 'widget' })
}

/** Báo cho player biết trang muốn nhận sự kiện (onReady, onError...). */
export const LISTENING_MESSAGE = JSON.stringify({ event: 'listening', id: 1, channel: 'widget' })

const PlayerEventSchema = z.object({
  event: z.string(),
  info: z.unknown().optional(),
})

export type PlayerEvent = { kind: 'ready' } | { kind: 'error'; code: number } | null

/** Tin nhắn từ iframe là dữ liệu NGOÀI -> parse an toàn, bỏ qua mọi thứ không nhận ra. */
export function parsePlayerMessage(data: unknown): PlayerEvent {
  if (typeof data !== 'string') return null
  let json: unknown
  try {
    json = JSON.parse(data)
  } catch {
    return null
  }
  const parsed = PlayerEventSchema.safeParse(json)
  if (!parsed.success) return null
  if (parsed.data.event === 'onReady') return { kind: 'ready' }
  if (parsed.data.event === 'onError') return { kind: 'error', code: typeof parsed.data.info === 'number' ? parsed.data.info : 0 }
  return null
}

/** Mã lỗi của YouTube -> câu dễ hiểu. */
export function playerErrorText(code: number): string {
  if (code === 101 || code === 150) return 'Chủ kênh không cho phát video này ở trang khác. Chọn bài khác nhé.'
  if (code === 100) return 'Video đã bị xóa hoặc để riêng tư.'
  if (code === 2) return 'Đường dẫn không đúng.'
  return 'YouTube không phát được mục này.'
}

/** Âm lượng tổng 0–1 của app -> 0–100 của YouTube. */
export const toYouTubeVolume = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100)

/**
 * Danh sách ban đầu: RỖNG — người dùng tự dán nhạc mình thích. (Đã thử gợi ý sẵn luồng Lofi Girl
 * nhưng kênh chặn phát nhúng, lỗi 150 — không để sẵn thứ bấm vào là lỗi.)
 */
export const STARTER_YOUTUBE: YouTubeItem[] = []
