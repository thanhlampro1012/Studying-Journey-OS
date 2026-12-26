/**
 * Động cơ tính điểm kinh nghiệm (XP), chuỗi ngày học (streak) và lượt đóng băng (streak freezes)
 * hoàn toàn từ tiến độ học thật: phiên tập trung, chương đã học, thẻ SM-2 đã ôn, lượt thi thử.
 * Hàm thuần — không đọc đồng hồ hệ thống, test trực tiếp bằng Vitest.
 */
import { dayKey } from '@/features/analytics/lib/studyStats'
import type { ReviewCard } from '@/types/cards'
import type { FocusSession, Subject } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'

export const XP_PER_CHAPTER = 50
export const XP_PER_FOCUS_MINUTE = 2
export const XP_PER_CARD_REP = 10
export const XP_PER_CARD_ATTEMPT = 5
export const XP_PER_EXAM_BASE = 30
export const BASE_STREAK_FREEZES = 1
export const MAX_STREAK_FREEZES = 5
export const ACTIVE_DAYS_PER_FREEZE = 7

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Giới hạn số chương hoàn thành không bao giờ vượt quá `targetChapters` (chống bấm nhanh `+1 chương`). */
export function nextCompletedChapters(completed: number, target: number): number {
  if (target <= 0) return Math.max(0, completed)
  return Math.min(target, Math.max(0, completed) + 1)
}

export interface SubjectXpInput {
  sessions: readonly Pick<FocusSession, 'subjectId' | 'actualMinutes'>[]
  cards: readonly Pick<ReviewCard, 'subjectId' | 'repetitions' | 'lastReviewedAt'>[]
  attempts: readonly Pick<ExamAttempt, 'subjectId' | 'scorePct'>[]
}

/** Tính XP thực tế của một môn từ chương đã học + phút tập trung + lượt ôn thẻ SM-2 + bài thi thử. */
export function computeSubjectXp(
  subject: Pick<Subject, 'id' | 'completedChapters'>,
  input: SubjectXpInput,
): number {
  const chapterXp = Math.max(0, subject.completedChapters) * XP_PER_CHAPTER
  const focusMinutes = input.sessions
    .filter((s) => s.subjectId === subject.id)
    .reduce((sum, s) => sum + Math.max(0, s.actualMinutes), 0)
  const focusXp = Math.round(focusMinutes) * XP_PER_FOCUS_MINUTE
  const cardXp = input.cards
    .filter((c) => c.subjectId === subject.id)
    .reduce((sum, c) => {
      if (c.repetitions > 0) return sum + c.repetitions * XP_PER_CARD_REP
      return c.lastReviewedAt ? sum + XP_PER_CARD_ATTEMPT : sum
    }, 0)
  const examXp = input.attempts
    .filter((a) => a.subjectId === subject.id)
    .reduce((sum, a) => sum + XP_PER_EXAM_BASE + Math.round(Math.max(0, Math.min(100, a.scorePct)) * 0.5), 0)

  return chapterXp + focusXp + cardXp + examXp
}

export interface StreakMetrics {
  streakCount: number
  streakFreezes: number
  freezesUsed: number
  totalActiveDays: number
}

/**
 * Tính chuỗi ngày học thật + lượt đóng băng còn lại:
 * - Ngày có hoạt động = có phút tập trung > 0 HOẶC có ôn thẻ SM-2 HOẶC có nộp bài thi thử.
 * - Mỗi 7 ngày học tích lũy nhận thêm 1 lượt đóng băng (tối đa 5, khởi đầu 1).
 * - Khi nghỉ đúng 1 ngày xen giữa, tự động dùng 1 lượt đóng băng để giữ chuỗi không đứt.
 */
export function computeStreakMetrics(
  args: {
    byDay?: ReadonlyMap<string, number>
    sessions?: readonly Pick<FocusSession, 'startedAt' | 'actualMinutes'>[]
    cards?: readonly Pick<ReviewCard, 'lastReviewedAt'>[]
    attempts?: readonly Pick<ExamAttempt, 'completedAt'>[]
  },
  now: Date,
): StreakMetrics {
  const active = new Set<string>()
  if (args.byDay) {
    for (const [key, minutes] of args.byDay) {
      if (minutes > 0) active.add(key)
    }
  }
  for (const s of args.sessions ?? []) {
    if (s.actualMinutes > 0) active.add(dayKey(new Date(s.startedAt)))
  }
  for (const c of args.cards ?? []) {
    if (c.lastReviewedAt) active.add(dayKey(new Date(c.lastReviewedAt)))
  }
  for (const a of args.attempts ?? []) {
    active.add(dayKey(new Date(a.completedAt)))
  }

  const today = startOfDay(now)
  const todayKey = dayKey(today)
  // Không tính ngày tương lai nếu đồng hồ lệch
  for (const key of active) {
    if (key > todayKey) active.delete(key)
  }

  const totalActiveDays = active.size
  const earnedFreezes = Math.min(MAX_STREAK_FREEZES, BASE_STREAK_FREEZES + Math.floor(totalActiveDays / ACTIVE_DAYS_PER_FREEZE))
  let freezesAvailable = earnedFreezes
  let freezesUsed = 0
  let streakCount = 0

  let cursor = active.has(todayKey) ? today : addDays(today, -1)
  // Nếu hôm qua cũng nghỉ nhưng hôm kia có học và còn lượt đóng băng -> giữ chuỗi qua 1 ngày nghỉ hôm qua
  if (!active.has(dayKey(cursor)) && active.has(dayKey(addDays(cursor, -1))) && freezesAvailable > 0) {
    freezesAvailable--
    freezesUsed++
    cursor = addDays(cursor, -1)
  }

  for (let guard = 0; guard < 3660; guard++) {
    const key = dayKey(cursor)
    if (active.has(key)) {
      streakCount++
      cursor = addDays(cursor, -1)
      continue
    }
    const prevKey = dayKey(addDays(cursor, -1))
    if (streakCount > 0 && freezesAvailable > 0 && active.has(prevKey)) {
      freezesAvailable--
      freezesUsed++
      cursor = addDays(cursor, -1)
      continue
    }
    break
  }

  return { streakCount, streakFreezes: freezesAvailable, freezesUsed, totalActiveDays }
}

export interface GamificationSummary extends StreakMetrics {
  subjectXp: Map<string, number>
  totalXp: number
}

export function computeGamification(
  args: {
    subjects: readonly Pick<Subject, 'id' | 'completedChapters'>[]
    byDay?: ReadonlyMap<string, number>
    sessions: readonly Pick<FocusSession, 'subjectId' | 'startedAt' | 'actualMinutes'>[]
    cards: readonly Pick<ReviewCard, 'subjectId' | 'repetitions' | 'lastReviewedAt'>[]
    attempts: readonly Pick<ExamAttempt, 'subjectId' | 'scorePct' | 'completedAt'>[]
  },
  now: Date,
): GamificationSummary {
  const streak = computeStreakMetrics(args, now)
  const subjectXp = new Map<string, number>()
  let totalXp = 0
  for (const subject of args.subjects) {
    const xp = computeSubjectXp(subject, args)
    subjectXp.set(subject.id, xp)
    totalXp += xp
  }
  return { ...streak, subjectXp, totalXp }
}
