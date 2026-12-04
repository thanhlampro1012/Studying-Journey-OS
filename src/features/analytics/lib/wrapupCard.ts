/**
 * Dữ liệu cho ảnh "Tổng kết tuần" — hàm thuần, nhận `now` để test được.
 * Phần vẽ (Canvas) nằm ở drawWrapup.ts và chỉ đọc object này, không tự tính gì.
 */
import type { ReviewCard } from '@/types/cards'
import type { AlgoProblem, FocusSession, Mistake, Subject } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'
import { changePct, dayKey, minutesByDay, startOfWeek } from './studyStats'

export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const

export interface WrapupInput {
  sessions: readonly FocusSession[]
  attempts: readonly ExamAttempt[]
  mistakes: readonly Mistake[]
  problems: readonly AlgoProblem[]
  cards: readonly Pick<ReviewCard, 'lastReviewedAt'>[]
  subjects: readonly Pick<Subject, 'id' | 'name' | 'colorHex'>[]
}

export interface WrapupCard {
  /** Thứ Hai đầu tuần (khóa ngày địa phương) — dùng đặt tên file. */
  weekKey: string
  rangeLabel: string
  totalMinutes: number
  deltaPct: number | null
  days: { label: string; minutes: number }[]
  topSubject: { name: string; colorHex: string; minutes: number; share: number } | null
  /** Khung 2 giờ học nhiều nhất trong ngày, vd. { from: 20, to: 22 }. */
  peakWindow: { from: number; to: number } | null
  /** Số ngày trong tuần có ít nhất một phiên tập trung (0–7). */
  activeDays: number
  cardsReviewed: number
  exams: number
  avgScore: number | null
  newMistakes: number
  masteredMistakes: number
  solved: number
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const dm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`

/** Khung `width` giờ liên tiếp có nhiều phút nhất (theo giờ bắt đầu phiên); hòa thì lấy khung sớm hơn. */
export function peakHours(sessions: readonly Pick<FocusSession, 'startedAt' | 'actualMinutes'>[], width = 2): { from: number; to: number } | null {
  const byHour = Array.from({ length: 24 }, () => 0)
  for (const s of sessions) {
    const h = new Date(s.startedAt).getHours()
    byHour[h] = (byHour[h] ?? 0) + s.actualMinutes
  }
  let best = -1
  let bestSum = 0
  for (let h = 0; h + width <= 24; h++) {
    const sum = byHour.slice(h, h + width).reduce((a, b) => a + b, 0)
    if (sum > bestSum) {
      bestSum = sum
      best = h
    }
  }
  return best < 0 ? null : { from: best, to: best + width }
}

/**
 * @param weekOffset 0 = tuần này (từ thứ Hai), -1 = tuần trước.
 */
export function buildWrapupCard(input: WrapupInput, now: Date, weekOffset = 0): WrapupCard {
  const start = addDays(startOfWeek(now), weekOffset * 7)
  const end = addDays(start, 7)
  const prevStart = addDays(start, -7)
  const inRange = (iso: string | null, from = start, to = end) => iso !== null && new Date(iso) >= from && new Date(iso) < to

  const sessions = input.sessions.filter((s) => inRange(s.startedAt))
  const prevMinutes = input.sessions.filter((s) => inRange(s.startedAt, prevStart, start)).reduce((a, s) => a + s.actualMinutes, 0)
  const totalMinutes = sessions.reduce((a, s) => a + s.actualMinutes, 0)

  const byDay = minutesByDay(sessions)
  const days = WEEKDAY_LABELS.map((label, i) => ({ label, minutes: byDay.get(dayKey(addDays(start, i))) ?? 0 }))

  const bySubject = new Map<string, number>()
  for (const s of sessions) if (s.subjectId) bySubject.set(s.subjectId, (bySubject.get(s.subjectId) ?? 0) + s.actualMinutes)
  const top = [...bySubject.entries()].sort((a, b) => b[1] - a[1])[0]
  const topMeta = top ? input.subjects.find((s) => s.id === top[0]) : undefined

  const attempts = input.attempts.filter((a) => inRange(a.completedAt))

  return {
    weekKey: dayKey(start),
    rangeLabel: `${dm(start)} – ${dm(addDays(end, -1))}/${addDays(end, -1).getFullYear()}`,
    totalMinutes,
    deltaPct: changePct(totalMinutes, prevMinutes),
    days,
    topSubject:
      top && topMeta && totalMinutes > 0
        ? { name: topMeta.name, colorHex: topMeta.colorHex, minutes: top[1], share: top[1] / totalMinutes }
        : null,
    peakWindow: peakHours(sessions),
    activeDays: days.filter((d) => d.minutes > 0).length,
    cardsReviewed: input.cards.filter((c) => inRange(c.lastReviewedAt)).length,
    exams: attempts.length,
    avgScore: attempts.length ? Math.round(attempts.reduce((a, x) => a + x.scorePct, 0) / attempts.length) : null,
    newMistakes: input.mistakes.filter((m) => inRange(m.createdAt)).length,
    masteredMistakes: input.mistakes.filter((m) => m.mastered).length,
    solved: input.problems.filter((p) => inRange(p.solvedAt)).length,
  }
}

/** "12,5 giờ" / "45 phút" — kiểu số Việt Nam (dấu phẩy thập phân). */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} phút`
  const hours = Math.round((minutes / 60) * 10) / 10
  return `${String(hours).replace('.', ',')} giờ`
}

/**
 * Cắt chữ cho vừa `maxWidth`, thêm "…". `measure` được truyền vào (ctx.measureText trong app,
 * hàm giả trong test) nên logic cắt test được mà không cần Canvas thật.
 */
export function fitText(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (measure(text.slice(0, mid).trimEnd() + '…') <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return text.slice(0, lo).trimEnd() + '…'
}

export function wrapupFileName(card: Pick<WrapupCard, 'weekKey'>): string {
  return `studyos-tong-ket-tuan-${card.weekKey}.png`
}
