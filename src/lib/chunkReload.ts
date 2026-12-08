/**
 * Lệch phiên bản sau khi deploy: tên file JS có mã hash (index-abc.js). Bản mới lên thì file cũ bị xóa,
 * tab đang mở vẫn chạy code cũ -> mở trang lazy chưa tải sẽ xin file cũ -> 404
 * ("Failed to fetch dynamically imported module"). Cách chữa: tải lại trang một lần để nhận bản mới.
 *
 * Chốt chặn: nếu vừa tự tải lại trong RELOAD_WINDOW_MS mà vẫn lỗi (mạng hỏng thật) thì KHÔNG tải lại nữa,
 * tránh vòng lặp vô hạn; khi đó Error Boundary hiện nút để người dùng tự bấm.
 */

const KEY = 'studyos:chunk-reload-at'
const RELOAD_WINDOW_MS = 15_000

/** Thông báo lỗi tải module động của Chrome/Edge, Firefox, Safari và lỗi preload CSS của Vite. */
const PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
]

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return PATTERNS.some((p) => p.test(message))
}

interface ReloadDeps {
  storage: Pick<Storage, 'getItem' | 'setItem'>
  now: () => number
  reload: () => void
}

/** Tải lại trang nếu chưa tự tải lại gần đây. Trả về true nếu đã gọi reload. */
export function reloadOnce(deps: ReloadDeps): boolean {
  try {
    const last = Number(deps.storage.getItem(KEY) ?? 0)
    if (Number.isFinite(last) && deps.now() - last < RELOAD_WINDOW_MS) return false
    deps.storage.setItem(KEY, String(deps.now()))
  } catch {
    return false // sessionStorage bị chặn: không có chốt chặn thì không tự tải lại
  }
  deps.reload()
  return true
}

export const reloadForNewVersion = () =>
  reloadOnce({ storage: sessionStorage, now: Date.now, reload: () => window.location.reload() })

/** Gọi một lần ở main.tsx: Vite phát `vite:preloadError` khi import động thất bại. */
export function installChunkReload(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewVersion()) event.preventDefault() // đang tải lại: không ném lỗi ra UI
  })
}
