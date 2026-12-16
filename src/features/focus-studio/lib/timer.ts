/**
 * Máy trạng thái Pomodoro / Flowtime — hàm thuần, bất biến (immutable), không đọc đồng hồ hệ thống:
 * mọi hàm nhận `now` (ms epoch) làm tham số -> test được chính xác tới từng mili-giây.
 *
 * TẠI SAO dùng `endTimestamp` thay vì setInterval trừ 1s: trình duyệt bóp timer của tab ẩn
 * (có khi chỉ chạy 1 lần/phút), nên đếm lùi kiểu cộng dồn sẽ trôi. Lưu mốc tuyệt đối rồi tính
 * `endTimestamp - now` thì luôn đúng, dù tab ngủ hay máy vừa thức dậy từ Sleep.
 */

export type TimerMode = 'pomodoro' | 'flowtime'
export type TimerPhase = 'focus' | 'break'

interface TimerBase {
  /** Cùng một phiên giữ nguyên ID qua các tab, reload và Realtime. */
  sessionId?: string
  mode: TimerMode
  phase: TimerPhase
  /** Thời lượng dự kiến của pha hiện tại (ms). Flowtime pha focus: 0 = không giới hạn. */
  plannedMs: number
  /** Mốc bắt đầu pha hiện tại (lần đầu bấm Start) — dùng để lưu focus_sessions.started_at. */
  startedAt: number
}

export type TimerState =
  | { status: 'idle' }
  | (TimerBase & {
      status: 'running'
      /** Mốc kết thúc tuyệt đối (ms); null với Flowtime. Không dùng Infinity vì JSON hóa thành null. */
      endTimestamp: number | null
      elapsedBeforeMs: number
      resumedAt: number
    })
  | (TimerBase & { status: 'paused'; elapsedMs: number })
  | (TimerBase & { status: 'finished'; elapsedMs: number; endedAt: number })

export const IDLE: TimerState = { status: 'idle' }

const MINUTE = 60_000

export function startTimer(
  config: { mode: TimerMode; phase?: TimerPhase; minutes: number; sessionId?: string },
  now: number,
): TimerState {
  const phase = config.phase ?? 'focus'
  const unlimited = config.mode === 'flowtime' && phase === 'focus'
  const plannedMs = unlimited ? 0 : Math.max(1, Math.round(config.minutes * MINUTE))
  return {
    status: 'running',
    sessionId: config.sessionId,
    mode: config.mode,
    phase,
    plannedMs,
    startedAt: now,
    resumedAt: now,
    elapsedBeforeMs: 0,
    endTimestamp: unlimited ? null : now + plannedMs,
  }
}

/** Thời gian đã tập trung thực sự (không tính lúc pause), không vượt quá plannedMs. */
export function elapsedMs(state: TimerState, now: number): number {
  switch (state.status) {
    case 'idle':
      return 0
    case 'paused':
    case 'finished':
      return state.elapsedMs
    case 'running': {
      const raw = state.elapsedBeforeMs + Math.max(0, now - state.resumedAt)
      return state.plannedMs > 0 ? Math.min(raw, state.plannedMs) : raw
    }
  }
}

/** Thời gian còn lại; `null` với Flowtime (đếm xuôi, không có mốc kết thúc). */
export function remainingMs(state: TimerState, now: number): number | null {
  if (state.status === 'idle') return null
  if (state.plannedMs === 0) return null
  return Math.max(0, state.plannedMs - elapsedMs(state, now))
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'running') return state
  const { endTimestamp: _e, elapsedBeforeMs: _b, resumedAt: _r, ...base } = state
  return { ...base, status: 'paused', elapsedMs: elapsedMs(state, now) }
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'paused') return state
  const { elapsedMs: done, ...base } = state
  return {
    ...base,
    status: 'running',
    resumedAt: now,
    elapsedBeforeMs: done,
    endTimestamp: base.plannedMs > 0 ? now + (base.plannedMs - done) : null,
  }
}

/** Kết thúc phiên (hết giờ tự động, hoặc người dùng bấm "Xong" — bắt buộc với Flowtime). */
export function finishTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'running' && state.status !== 'paused') return state
  const done = elapsedMs(state, now)
  const { sessionId, mode, phase, plannedMs, startedAt } = state
  return { status: 'finished', sessionId, mode, phase, plannedMs, startedAt, elapsedMs: done, endedAt: now }
}

/**
 * Gọi định kỳ (mỗi giây, hoặc khi tab hiện lại). Nếu đã quá mốc -> chuyển sang finished,
 * với endedAt = đúng mốc kết thúc chứ không phải lúc tick (tab ngủ 10 phút vẫn ghi đúng giờ).
 */
export function tickTimer(state: TimerState, now: number): TimerState {
  if (state.status !== 'running' || state.endTimestamp === null) return state
  if (now < state.endTimestamp) return state
  return finishTimer(state, state.endTimestamp)
}

/** Số phút ghi vào nhật ký focus_sessions (làm tròn xuống, phiên < 1 phút = 0). */
export function focusedMinutes(state: TimerState, now: number): number {
  return Math.floor(elapsedMs(state, now) / MINUTE)
}

/** Định dạng mm:ss hoặc h:mm:ss cho đồng hồ. Làm tròn LÊN để không hiện 00:00 khi còn 0.4s. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000)
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}
