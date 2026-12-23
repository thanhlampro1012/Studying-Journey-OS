/**
 * Dữ liệu và câu chữ cho phiếu bé ngoan cuối tuần. Hàm thuần, nhận `now` để test được.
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
  if (best < 0) return null
  // Giờ đầu khung không học phút nào thì dời khung tới đúng lúc bắt đầu ngồi học
  while (byHour[best] === 0 && best + width < 24) best++
  return { from: best, to: best + width }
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
    rangeLabel: `${dm(start)} đến ${dm(addDays(end, -1))}/${addDays(end, -1).getFullYear()}`,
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

/** Học từ chừng này ngày trong tuần thì được phiếu bé ngoan. */
export const GOOD_WEEK_DAYS = 5
export const isGoodWeek = (card: Pick<WrapupCard, 'activeDays'>): boolean => card.activeDays >= GOOD_WEEK_DAYS

/** Mấy dòng viết tay trên phiếu, chỉ kể những gì tuần đó có làm. */
export function slipLines(card: WrapupCard): string[] {
  if (card.totalMinutes === 0) return ['Tuần này chưa có buổi tự học nào.']
  const did = [
    card.cardsReviewed ? `ôn ${card.cardsReviewed} thẻ` : '',
    card.exams ? `làm ${card.exams} đề${card.avgScore === null ? '' : `, trung bình ${String(Math.round(card.avgScore) / 10).replace('.', ',')} điểm`}` : '',
    card.newMistakes ? `ghi lại ${card.newMistakes} lỗi sai` : '',
    card.solved ? `giải ${card.solved} bài thuật toán` : '',
  ].filter(Boolean)
  return [
    `Tự học ${card.activeDays} ngày, tổng ${formatDuration(card.totalMinutes)}.`,
    card.topSubject ? `Học nhiều nhất môn ${card.topSubject.name}.` : '',
    card.peakWindow ? `Hay ngồi vào bàn từ ${card.peakWindow.from}h đến ${card.peakWindow.to}h.` : '',
    did.length ? `Trong tuần đã ${did.join(', ')}.` : '',
  ].filter(Boolean)
}

/** Đọc như người nói: "45 phút", "1 giờ 12 phút", "2 giờ rưỡi". */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes)
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (!hours) return `${rest} phút`
  return `${hours} giờ${rest === 30 ? ' rưỡi' : rest ? ` ${rest} phút` : ''}`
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
  return `phieu-be-ngoan-${card.weekKey}.png`
}
