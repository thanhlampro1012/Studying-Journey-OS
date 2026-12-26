/**
 * Thống kê LinhLam luôn mới qua 2 lớp an toàn:
 * 1. Cầu `postMessage` có xác thực chặt `event.origin` (khớp `vocabAppUrl`).
 * 2. Fallback chỉ-đọc từ `localStorage` cùng origin (`storage` event + khi tab hiện lại + mỗi phút).
 */
import { useMemo, useSyncExternalStore } from 'react'
import { vocabAppUrl } from '@/lib/env'
import { LINHLAM_STORE_KEY, parseLinhLamPostMessage, parseLinhLamStats, type LinhLamStats } from './lib/linhlamStats'

function readRaw(): string {
  try {
    return localStorage.getItem(LINHLAM_STORE_KEY) ?? ''
  } catch {
    return '' // trình duyệt chặn bộ nhớ (chế độ riêng tư nghiêm ngặt)
  }
}

let bridgeStats: LinhLamStats | null = null
let bridgeVersion = 0
/** "<phút>|<bridgeVersion>|<chuỗi thô>": so sánh bằng `===`, chỉ parse lại khi dữ liệu hoặc phút đổi. */
let cached: string | null = null

const refresh = () => {
  cached = `${Math.floor(Date.now() / 60_000)}|${bridgeVersion}|${readRaw()}`
}

function subscribe(onChange: () => void) {
  const update = () => {
    refresh()
    onChange()
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === LINHLAM_STORE_KEY) {
      bridgeStats = null
      bridgeVersion++
      update()
    }
  }
  const onMessage = (e: MessageEvent) => {
    const incoming = parseLinhLamPostMessage(e.data, e.origin, vocabAppUrl, new Date())
    if (!incoming) return
    bridgeStats = incoming
    bridgeVersion++
    update()
  }
  const onVisible = () => document.visibilityState === 'visible' && update()
  const timer = window.setInterval(update, 60_000)
  window.addEventListener('storage', onStorage)
  window.addEventListener('message', onMessage)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('message', onMessage)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

function getSnapshot(): string {
  if (cached === null) refresh()
  return cached ?? '0|0|'
}

export function useLinhLamStats(): LinhLamStats | null {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => '0|0|')
  return useMemo(() => {
    if (bridgeStats) return bridgeStats
    const first = snap.indexOf('|')
    const second = snap.indexOf('|', first + 1)
    const raw = second >= 0 ? snap.slice(second + 1) : ''
    return parseLinhLamStats(raw || null, new Date())
  }, [snap])
}
