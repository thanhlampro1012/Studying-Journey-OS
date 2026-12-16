/**
 * "Nhịp tim" của Focus Dock: component không render gì, gắn ở GỐC app (trên cả ModeGate)
 * nên chạy liên tục bất kể đang ở trang nào, chế độ nào, kể cả màn hình chào.
 *
 * - Tick mỗi giây + ngay khi tab hiện lại (`visibilitychange`) để bắt kịp sau khi bị bóp timer.
 * - Hiển thị thời gian còn lại trên tiêu đề tab/cửa sổ PWA (thấy được cả khi thu nhỏ trên Taskbar).
 */
import { useEffect } from 'react'
import { syncFocusTab, useFocusStore } from './focusStore'
import { elapsedMs, formatClock, remainingMs } from './lib/timer'

const BASE_TITLE = 'StudyOS'

export function FocusTicker() {
  const timer = useFocusStore((s) => s.timer)
  const tick = useFocusStore((s) => s.tick)

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === useFocusStore.persist?.getOptions().name) syncFocusTab()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    tick(Date.now()) // bắt kịp ngay khi mở app (phiên có thể đã hết giờ lúc app đóng)
    if (timer.status !== 'running') {
      document.title = timer.status === 'paused' ? `Tạm dừng · ${BASE_TITLE}` : BASE_TITLE
      return
    }
    const update = () => {
      const now = Date.now()
      tick(now)
      const state = useFocusStore.getState().timer
      if (state.status !== 'running') return
      const left = remainingMs(state, now)
      const phase = state.phase === 'break' ? 'Nghỉ' : 'Tập trung'
      document.title = `${formatClock(left ?? elapsedMs(state, now))} ${phase} · ${BASE_TITLE}`
    }
    update()
    const id = window.setInterval(update, 1000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncFocusTab()
        update()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [timer, tick])

  return null
}
