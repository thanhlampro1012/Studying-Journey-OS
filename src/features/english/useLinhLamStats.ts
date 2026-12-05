/**
 * Thống kê LinhLam luôn mới: đọc lại khi LinhLam (trong iframe hoặc tab khác) ghi localStorage
 * (sự kiện `storage` bắn sang mọi document KHÁC cùng origin), khi tab hiện lại, và mỗi phút
 * (thẻ đến hạn thay đổi theo thời gian dù không ai ghi gì).
 * Chuỗi thô được giữ trong bộ nhớ, chỉ đọc lại khi có sự kiện -> render không phải đọc localStorage.
 */
import { useMemo, useSyncExternalStore } from 'react'
import { LINHLAM_STORE_KEY, parseLinhLamStats, type LinhLamStats } from './lib/linhlamStats'

function readRaw(): string {
  try {
    return localStorage.getItem(LINHLAM_STORE_KEY) ?? ''
  } catch {
    return '' // trình duyệt chặn bộ nhớ (chế độ riêng tư nghiêm ngặt)
  }
}

/** "<phút>|<chuỗi thô>": so sánh bằng `===`, chỉ parse lại khi dữ liệu hoặc phút đổi. */
let cached: string | null = null
const refresh = () => {
  cached = `${Math.floor(Date.now() / 60_000)}|${readRaw()}`
}

function subscribe(onChange: () => void) {
  const update = () => {
    refresh()
    onChange()
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === LINHLAM_STORE_KEY) update()
  }
  const onVisible = () => document.visibilityState === 'visible' && update()
  const timer = window.setInterval(update, 60_000)
  window.addEventListener('storage', onStorage)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('storage', onStorage)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

function getSnapshot(): string {
  if (cached === null) refresh()
  return cached ?? '0|'
}

export function useLinhLamStats(): LinhLamStats | null {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => '0|')
  return useMemo(() => parseLinhLamStats(snap.slice(snap.indexOf('|') + 1) || null, new Date()), [snap])
}
