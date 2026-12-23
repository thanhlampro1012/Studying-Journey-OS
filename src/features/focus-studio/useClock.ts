import { useEffect, useState } from 'react'
import { useFocusStore } from './focusStore'
import { elapsedMs, formatClock, remainingMs } from './lib/timer'

/**
 * Giá trị đồng hồ để hiển thị. Chỉ component dùng hook này re-render mỗi giây
 * (không phải cả AppShell) -> giữ UI nhẹ khi đang học.
 */
export function useClock() {
  const timer = useFocusStore((s) => s.timer)
  const config = useFocusStore((s) => s.config)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setNow(Date.now())
    if (timer.status !== 'running') return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [timer])

  if (timer.status === 'idle') {
    const idleMs = config.mode === 'flowtime' ? 0 : config.focusMinutes * 60_000
    return { text: formatClock(idleMs), progress: 0, elapsedMinutes: 0, timer }
  }
  const left = remainingMs(timer, now)
  const elapsed = elapsedMs(timer, now)
  return {
    text: formatClock(left ?? elapsed),
    progress: timer.plannedMs > 0 ? Math.min(1, elapsed / timer.plannedMs) : 0,
    elapsedMinutes: elapsed / 60_000,
    timer,
  }
}
