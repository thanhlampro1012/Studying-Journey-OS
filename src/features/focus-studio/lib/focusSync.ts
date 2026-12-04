/**
 * Realtime Pomodoro — logic thuần (không biết Supabase, không đọc đồng hồ hệ thống).
 *
 * TẠI SAO chỉ gửi TRẠNG THÁI chứ không gửi từng giây: đồng hồ đã lưu mốc tuyệt đối
 * (`endTimestamp`, xem timer.ts), nên mỗi thiết bị tự tính thời gian còn lại. Chỉ cần báo khi người
 * dùng bấm Start / Pause / Resume / Xong / Hủy / Nghỉ: vài tin nhắn mỗi phiên, không phải 1.500.
 *
 * Hai thiết bị có thể lệch giờ hệ thống vài giây: tin nhắn mang `sentAt` (giờ máy gửi), máy nhận
 * dời mọi mốc thời gian theo độ lệch đó. Độ trễ mạng (~100ms) bị tính nhầm vào độ lệch nhưng không
 * đáng kể với đồng hồ hiển thị theo giây.
 */
import { z } from 'zod'
import { FocusConfigSchema, TimerStateSchema } from '../focusPersistence'
import type { TimerState } from './timer'

export const FocusSyncMessageSchema = z.object({
  /** Thiết bị gửi. */
  deviceId: z.string().min(1).max(64),
  /** Thiết bị đã bấm Start phiên này: chỉ nó ghi nhật ký (Micro-Log), máy khác chỉ hiển thị theo. */
  owner: z.string().min(1).max(64).nullable(),
  /** Số thứ tự thay đổi (đơn điệu tăng giữa các thiết bị, kiểu Lamport): tin cũ đến muộn bị bỏ. */
  rev: z.number().int().nonnegative(),
  sentAt: z.number(),
  timer: TimerStateSchema,
  config: FocusConfigSchema,
  subjectId: z.string().nullable(),
  presetName: z.string().max(100).nullable(),
})
export type FocusSyncMessage = z.infer<typeof FocusSyncMessageSchema>

/** Lần đổi tiếp theo: lớn hơn mọi rev đã thấy, và gần giờ thật để hai máy ít khi trùng rev. */
export function nextRev(lastRev: number, now: number): number {
  return Math.max(lastRev + 1, Math.floor(now))
}

/**
 * Có áp tin nhắn này không? Rev lớn hơn thì nhận; bằng nhau (hai máy bấm cùng mili-giây) thì
 * máy có deviceId lớn hơn thắng -> mọi máy chọn cùng một kết quả, không giằng co qua lại.
 */
export function shouldApply(local: { rev: number; deviceId: string }, msg: Pick<FocusSyncMessage, 'rev' | 'deviceId'>): boolean {
  if (msg.deviceId === local.deviceId) return false
  if (msg.rev !== local.rev) return msg.rev > local.rev
  return msg.deviceId > local.deviceId
}

/** Dời mọi mốc thời gian tuyệt đối của đồng hồ đi `deltaMs` (đổi từ giờ máy gửi sang giờ máy nhận). */
export function shiftTimer(timer: TimerState, deltaMs: number): TimerState {
  if (timer.status === 'idle' || deltaMs === 0) return timer
  const startedAt = timer.startedAt + deltaMs
  switch (timer.status) {
    case 'running':
      return {
        ...timer,
        startedAt,
        resumedAt: timer.resumedAt + deltaMs,
        endTimestamp: timer.endTimestamp === null ? null : timer.endTimestamp + deltaMs,
      }
    case 'paused':
      return { ...timer, startedAt }
    case 'finished':
      return { ...timer, startedAt, endedAt: timer.endedAt + deltaMs }
  }
}

/** Độ lệch giờ lớn hơn mức này coi như dữ liệu hỏng (máy chỉnh sai năm...) -> không dời. */
const MAX_SKEW_MS = 12 * 60 * 60_000

/** Tin nhắn -> trạng thái đồng hồ theo giờ máy nhận. */
export function localizeTimer(msg: FocusSyncMessage, receivedAt: number): TimerState {
  const delta = receivedAt - msg.sentAt
  return shiftTimer(msg.timer, Math.abs(delta) > MAX_SKEW_MS ? 0 : delta)
}
