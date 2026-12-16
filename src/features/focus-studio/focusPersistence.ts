/**
 * Lưu/khôi phục trạng thái Focus Dock qua localStorage.
 * Dữ liệu đọc lại là "không tin cậy" (có thể hỏng hoặc từ phiên bản app cũ) -> validate Zod;
 * sai thì bỏ qua và dùng mặc định, tuyệt đối không để app crash khi khởi động.
 */
import { z } from 'zod'
import { AudioMixSchema } from '@/types/domain'
import { MAX_YOUTUBE_ITEMS, STARTER_YOUTUBE, YouTubeItemSchema } from './lib/youtube'

const base = {
  sessionId: z.uuid().optional(),
  mode: z.enum(['pomodoro', 'flowtime']),
  phase: z.enum(['focus', 'break']),
  plannedMs: z.number().nonnegative(),
  startedAt: z.number(),
}

export const TimerStateSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('idle') }),
  z.object({
    ...base,
    status: z.literal('running'),
    endTimestamp: z.number().nullable(),
    elapsedBeforeMs: z.number().nonnegative(),
    resumedAt: z.number(),
  }),
  z.object({ ...base, status: z.literal('paused'), elapsedMs: z.number().nonnegative() }),
  z.object({ ...base, status: z.literal('finished'), elapsedMs: z.number().nonnegative(), endedAt: z.number() }),
])

export const FocusConfigSchema = z.object({
  mode: z.enum(['pomodoro', 'flowtime']),
  focusMinutes: z.number().int().min(1).max(240),
  breakMinutes: z.number().int().min(1).max(60),
})
export type FocusConfig = z.infer<typeof FocusConfigSchema>

/** Phiên focus vừa kết thúc, chờ người dùng điền Micro-Log rồi mới ghi vào DB. */
export const FinishedSessionSchema = z.object({
  sessionId: z.uuid().optional(),
  mode: z.enum(['pomodoro', 'flowtime']),
  presetName: z.string().nullable(),
  subjectId: z.string().nullable(),
  plannedMinutes: z.number().int().nonnegative(),
  actualMinutes: z.number().int().nonnegative(),
  audioMix: AudioMixSchema.nullable(),
  startedAt: z.number(),
  endedAt: z.number(),
})
export type FinishedSession = z.infer<typeof FinishedSessionSchema>

export const PersistedFocusSchema = z.object({
  timer: TimerStateSchema,
  config: FocusConfigSchema,
  mix: AudioMixSchema,
  masterVolume: z.number().min(0).max(1),
  activePresetId: z.string().nullable(),
  activePresetName: z.string().nullable(),
  subjectId: z.string().nullable(),
  zenMode: z.boolean(),
  pendingLog: FinishedSessionSchema.nullable(),
  /** Realtime Pomodoro: thiết bị đã bấm Start phiên hiện tại (null = dữ liệu từ bản cũ = máy này). */
  owner: z.string().nullable().default(null),
  /** Realtime Pomodoro: số thứ tự thay đổi gần nhất đã thấy (xem lib/focusSync.ts). */
  rev: z.number().int().nonnegative().default(0),
  /** Nguồn âm thanh: bộ trộn tổng hợp (mưa, sóng não, noise) hoặc nhạc YouTube của người dùng. */
  audioSource: z.enum(['mix', 'youtube']).catch('mix').default('mix'),
  // `.catch`: một mục hỏng (sửa tay / bản cũ) chỉ làm mất danh sách nhạc, KHÔNG làm mất đồng hồ + cấu hình
  youtubeList: z.array(YouTubeItemSchema).max(MAX_YOUTUBE_ITEMS).catch(STARTER_YOUTUBE).default(STARTER_YOUTUBE),
  youtubeActiveId: z.string().nullable().catch(null).default(null),
})
export type PersistedFocus = z.infer<typeof PersistedFocusSchema>

/** Gộp dữ liệu đã lưu vào state mặc định; dữ liệu hỏng -> giữ nguyên mặc định. */
export function mergePersisted<T extends PersistedFocus>(persisted: unknown, current: T): T {
  const parsed = PersistedFocusSchema.safeParse(persisted)
  return parsed.success ? { ...current, ...parsed.data } : current
}

/** Cùng trình duyệt dùng chung giờ và deviceId. Hết giờ tự nhiên và lưu nhật ký không tăng rev. */
export function mergeFocusTab<T extends PersistedFocus>(persisted: unknown, current: T): T {
  const parsed = PersistedFocusSchema.safeParse(persisted)
  if (!parsed.success || parsed.data.rev < current.rev) return current
  const other = parsed.data
  // Giữ nguyên tham chiếu khi đang nhập hoặc chờ lưu Micro-Log của cùng một phiên.
  const sameLog = (other.pendingLog?.sessionId ?? other.pendingLog?.startedAt) === (current.pendingLog?.sessionId ?? current.pendingLog?.startedAt)
  const pendingLog = sameLog ? current.pendingLog : other.pendingLog
  if (other.rev === current.rev && other.timer.status === current.timer.status && pendingLog === current.pendingLog) return current
  return {
    ...current, pendingLog, timer: other.timer, owner: other.owner, rev: other.rev,
    config: other.config, subjectId: other.subjectId, activePresetId: other.activePresetId, activePresetName: other.activePresetName,
  }
}
