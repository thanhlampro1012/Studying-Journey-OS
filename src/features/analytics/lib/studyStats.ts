/**
 * Thống kê học tập — hàm thuần (nhận `now`, không đọc đồng hồ), dữ liệu cỡ vài nghìn bản ghi nên chạy
 * thẳng trên main thread trong vài ms; nếu sau này tính trên dữ liệu lớn (Cloud nhiều năm) sẽ chuyển
 * sang SQL RPC / Web Worker.
 */
import { postMortem } from '@/features/exam/lib/examGrader'
import type { ReviewCard } from '@/types/cards'
import type { AlgoProblem, FocusSession, Mistake } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'

const DAY_MS = 86_400_000

/** Khóa ngày theo giờ ĐỊA PHƯƠNG (học lúc 23h vẫn tính cho hôm đó, không lệch sang UTC). */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** Thứ Hai đầu tuần (tuần Việt Nam bắt đầu từ thứ Hai). */
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7))

export function minutesByDay(sessions: readonly Pick<FocusSession, 'startedAt' | 'actualMinutes'>[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const s of sessions) {
    const key = dayKey(new Date(s.startedAt))
    map.set(key, (map.get(key) ?? 0) + s.actualMinutes)
  }
  return map
}

/**
 * Ghép phút học theo ngày từ 2 nguồn (Cloud Mode):
 *  - `remote`: RPC `focus_minutes_by_day` (database/006) cho phần lịch sử cũ — chỉ ~380 dòng thay vì mọi phiên;
 *  - `recent`: tính từ phiên tải về cho những ngày gần đây (>= `cutoffKey`), vì phiên vừa học lúc offline
 *    còn nằm trong hàng đợi, server chưa biết -> phải lấy từ client mới đủ.
 * Mỗi ngày chỉ lấy từ ĐÚNG một nguồn, không cộng trùng.
 */
export function mergeDailyMinutes(remote: ReadonlyMap<string, number>, recent: ReadonlyMap<string, number>, cutoffKey: string): Map<string, number> {
  const out = new Map<string, number>()
  for (const [day, minutes] of remote) if (day < cutoffKey) out.set(day, minutes)
  for (const [day, minutes] of recent) if (day >= cutoffKey) out.set(day, minutes)
  return out
}

/** Mức màu heatmap: 0 = không học, 1: <25', 2: <50', 3: <100', 4: >=100'. */
export const HEAT_THRESHOLDS = [25, 50, 100] as const
export function heatLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0
  if (minutes < HEAT_THRESHOLDS[0]) return 1
  if (minutes < HEAT_THRESHOLDS[1]) return 2
  if (minutes < HEAT_THRESHOLDS[2]) return 3
  return 4
}

export interface HeatCell {
  date: string
  minutes: number
  level: 0 | 1 | 2 | 3 | 4
  /** Ngày sau hôm nay (ô trống cuối lưới). */
  future: boolean
}

export interface Heatmap {
  /** Mỗi phần tử là một CỘT = một tuần, 7 ô từ thứ Hai tới Chủ nhật. */
  weeks: HeatCell[][]
  totalMinutes: number
  activeDays: number
}

export function buildHeatmap(byDay: ReadonlyMap<string, number>, now: Date, weekCount = 53): Heatmap {
  const today = startOfDay(now)
  const first = addDays(startOfWeek(today), -(weekCount - 1) * 7)
  const weeks: HeatCell[][] = []
  let totalMinutes = 0
  let activeDays = 0
  for (let w = 0; w < weekCount; w++) {
    const col: HeatCell[] = []
    for (let d = 0; d < 7; d++) {
      const date = addDays(first, w * 7 + d)
      const key = dayKey(date)
      const future = date.getTime() > today.getTime()
      const minutes = future ? 0 : (byDay.get(key) ?? 0)
      if (minutes > 0) {
        totalMinutes += minutes
        activeDays++
      }
      col.push({ date: key, minutes, level: heatLevel(minutes), future })
    }
    weeks.push(col)
  }
  return { weeks, totalMinutes, activeDays }
}

/** Chuỗi ngày học: hiện tại (tính tới hôm nay, hoặc hôm qua nếu hôm nay chưa học) và dài nhất. */
export function streaks(byDay: ReadonlyMap<string, number>, now: Date): { current: number; longest: number } {
  const active = (d: Date) => (byDay.get(dayKey(d)) ?? 0) > 0
  let cursor = startOfDay(now)
  if (!active(cursor)) cursor = addDays(cursor, -1)
  let current = 0
  while (active(cursor)) {
    current++
    cursor = addDays(cursor, -1)
  }
  const days = [...byDay.entries()].filter(([, m]) => m > 0).map(([k]) => k).sort()
  let longest = 0
  let run = 0
  let prev: number | null = null
  for (const k of days) {
    const [y, m, d] = k.split('-').map(Number)
    const t = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).getTime()
    run = prev !== null && Math.round((t - prev) / DAY_MS) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = t
  }
  return { current, longest }
}

/** Số thẻ đến hạn mỗi ngày trong `days` ngày tới; ngày 0 gồm cả thẻ đã quá hạn. */
export function dueForecast(cards: readonly Pick<ReviewCard, 'nextReviewAt'>[], now: Date, days = 7): { date: string; count: number }[] {
  const today = startOfDay(now)
  const buckets = Array.from({ length: days }, (_, i) => ({ date: dayKey(addDays(today, i)), count: 0 }))
  for (const c of cards) {
    const offset = Math.floor((startOfDay(new Date(c.nextReviewAt)).getTime() - today.getTime()) / DAY_MS)
    const bucket = buckets[Math.max(0, offset)]
    if (bucket && offset < days) bucket.count++
  }
  return buckets
}

export interface WeekStats {
  minutes: number
  sessions: number
  exams: number
  avgScore: number | null
  mistakes: number
  solved: number
}

function statsBetween(
  from: Date,
  to: Date,
  data: { sessions: readonly FocusSession[]; attempts: readonly ExamAttempt[]; mistakes: readonly Mistake[]; problems: readonly AlgoProblem[] },
): WeekStats {
  const inRange = (iso: string | null) => iso !== null && new Date(iso) >= from && new Date(iso) < to
  const sessions = data.sessions.filter((s) => inRange(s.startedAt))
  const attempts = data.attempts.filter((a) => inRange(a.completedAt))
  return {
    minutes: sessions.reduce((s, x) => s + x.actualMinutes, 0),
    sessions: sessions.length,
    exams: attempts.length,
    avgScore: attempts.length ? Math.round(attempts.reduce((s, a) => s + a.scorePct, 0) / attempts.length) : null,
    mistakes: data.mistakes.filter((m) => inRange(m.createdAt)).length,
    solved: data.problems.filter((p) => inRange(p.solvedAt)).length,
  }
}

/** Tuần này (từ thứ Hai) so với tuần trước. */
export function weeklyWrapUp(
  data: { sessions: readonly FocusSession[]; attempts: readonly ExamAttempt[]; mistakes: readonly Mistake[]; problems: readonly AlgoProblem[] },
  now: Date,
): { thisWeek: WeekStats; lastWeek: WeekStats; weekStart: string } {
  const start = startOfWeek(now)
  return {
    thisWeek: statsBetween(start, addDays(start, 7), data),
    lastWeek: statsBetween(addDays(start, -7), start, data),
    weekStart: dayKey(start),
  }
}

/** % thay đổi so với tuần trước; null khi tuần trước bằng 0 (không chia cho 0). */
export function changePct(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

export interface ChapterStat {
  chapterTag: string
  correct: number
  total: number
  accuracy: number
}

/** Gộp kết quả theo chương của mọi lượt thi -> chương yếu nhất trước (bỏ chương có < minQuestions câu). */
export function chapterWeakness(attempts: readonly ExamAttempt[], minQuestions = 2): ChapterStat[] {
  const map = new Map<string, { correct: number; total: number }>()
  for (const a of attempts) {
    for (const c of postMortem(a.snapshot.questions, a.snapshot.results).byChapter) {
      const cur = map.get(c.chapterTag) ?? { correct: 0, total: 0 }
      map.set(c.chapterTag, { correct: cur.correct + c.correct, total: cur.total + c.total })
    }
  }
  return [...map]
    .filter(([, v]) => v.total >= minQuestions)
    .map(([chapterTag, v]) => ({ chapterTag, ...v, accuracy: v.correct / v.total }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
}
