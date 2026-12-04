/**
 * Báo cáo tổng kết học kỳ — hàm thuần (nhận `now` / khoảng thời gian), test được.
 * Trang /report chỉ hiển thị object này rồi để trình duyệt in ra PDF.
 */
import { chapterWeakness, dayKey, minutesByDay, streaks, type ChapterStat } from '@/features/analytics/lib/studyStats'
import type { Readiness } from '@/lib/readiness'
import type { ReviewCard } from '@/types/cards'
import type { AlgoProblem, FocusSession, Mistake, RootCause, Subject } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'

export interface DateRange {
  from: Date
  /** Mốc kết thúc (không tính) — luôn là 0h của ngày sau ngày cuối. */
  to: Date
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/**
 * Học kỳ theo lịch phổ biến ở đại học Việt Nam:
 * - HK1: 01/08 -> hết 31/01 năm sau.
 * - HK2: 01/02 -> hết 31/07.
 */
export function currentSemester(now: Date): DateRange & { label: string } {
  const y = now.getFullYear()
  const m = now.getMonth() // 0 = tháng 1
  if (m >= 7) return { from: new Date(y, 7, 1), to: new Date(y + 1, 1, 1), label: `Học kỳ 1 · ${y}–${y + 1}` }
  if (m === 0) return { from: new Date(y - 1, 7, 1), to: new Date(y, 1, 1), label: `Học kỳ 1 · ${y - 1}–${y}` }
  return { from: new Date(y, 1, 1), to: new Date(y, 7, 1), label: `Học kỳ 2 · ${y - 1}–${y}` }
}

/** `days` ngày gần nhất, tính cả hôm nay. */
export function lastDays(now: Date, days: number): DateRange {
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return { from: new Date(to.getFullYear(), to.getMonth(), to.getDate() - days), to }
}

export interface ReportInput {
  sessions: readonly FocusSession[]
  attempts: readonly ExamAttempt[]
  mistakes: readonly Mistake[]
  problems: readonly AlgoProblem[]
  cards: readonly ReviewCard[]
  subjects: readonly Subject[]
  readiness: ReadonlyMap<string, Readiness>
}

export interface SubjectRow {
  subject: Subject
  minutes: number
  sessions: number
  exams: number
  avgScore: number | null
  openMistakes: number
  readiness: number | null
}

export interface SemesterReport {
  totals: {
    minutes: number
    sessions: number
    activeDays: number
    longestStreak: number
    exams: number
    avgScore: number | null
    mistakesLogged: number
    mistakesMastered: number
    solved: number
    cards: number
    /** Thẻ "vững": khoảng ôn >= 21 ngày (cùng ngưỡng với Readiness). */
    matureCards: number
  }
  months: { key: string; label: string; minutes: number }[]
  subjects: SubjectRow[]
  weakChapters: ChapterStat[]
  rootCauses: { cause: RootCause; count: number }[]
}

export const MATURE_INTERVAL_DAYS = 21

/** Các tháng (YYYY-MM) giao với khoảng [from, to). */
export function monthsInRange(range: DateRange): { key: string; label: string; start: Date; end: Date }[] {
  const out: { key: string; label: string; start: Date; end: Date }[] = []
  let cur = new Date(range.from.getFullYear(), range.from.getMonth(), 1)
  while (cur < range.to) {
    const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
    out.push({ key: `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`, label: `T${cur.getMonth() + 1}`, start: cur, end: next })
    cur = next
  }
  return out
}

export function buildSemesterReport(input: ReportInput, range: DateRange): SemesterReport {
  const inRange = (iso: string | null) => iso !== null && new Date(iso) >= range.from && new Date(iso) < range.to
  const sessions = input.sessions.filter((s) => inRange(s.startedAt))
  const attempts = input.attempts.filter((a) => inRange(a.completedAt))
  const mistakes = input.mistakes.filter((m) => inRange(m.createdAt))
  const byDay = minutesByDay(sessions)
  const avg = (xs: readonly ExamAttempt[]) => (xs.length ? Math.round(xs.reduce((s, a) => s + a.scorePct, 0) / xs.length) : null)

  const months = monthsInRange(range).map(({ key, label, start, end }) => ({
    key,
    label,
    minutes: sessions.filter((s) => new Date(s.startedAt) >= start && new Date(s.startedAt) < end).reduce((t, s) => t + s.actualMinutes, 0),
  }))

  const subjects = input.subjects
    .filter((s) => !s.isArchived)
    .map((subject): SubjectRow => {
      const ss = sessions.filter((x) => x.subjectId === subject.id)
      const aa = attempts.filter((x) => x.subjectId === subject.id)
      return {
        subject,
        minutes: ss.reduce((t, x) => t + x.actualMinutes, 0),
        sessions: ss.length,
        exams: aa.length,
        avgScore: avg(aa),
        openMistakes: input.mistakes.filter((m) => m.subjectId === subject.id && !m.mastered).length,
        readiness: input.readiness.get(subject.id)?.score ?? null,
      }
    })
    .sort((a, b) => b.minutes - a.minutes)

  const causeCount = new Map<RootCause, number>()
  for (const m of mistakes) causeCount.set(m.rootCause, (causeCount.get(m.rootCause) ?? 0) + 1)

  return {
    totals: {
      minutes: sessions.reduce((t, s) => t + s.actualMinutes, 0),
      sessions: sessions.length,
      activeDays: [...byDay.values()].filter((m) => m > 0).length,
      // chuỗi dài nhất CHỈ trong khoảng báo cáo (byDay đã lọc theo khoảng)
      longestStreak: streaks(byDay, new Date(range.to.getTime() - 1)).longest,
      exams: attempts.length,
      avgScore: avg(attempts),
      mistakesLogged: mistakes.length,
      mistakesMastered: mistakes.filter((m) => m.mastered).length,
      solved: input.problems.filter((p) => inRange(p.solvedAt)).length,
      cards: input.cards.length,
      matureCards: input.cards.filter((c) => c.intervalDays >= MATURE_INTERVAL_DAYS).length,
    },
    months,
    subjects,
    weakChapters: chapterWeakness(attempts).slice(0, 5),
    rootCauses: [...causeCount].map(([cause, count]) => ({ cause, count })).sort((a, b) => b.count - a.count),
  }
}

/** "01/08/2026 – 31/01/2027" (ngày cuối = to - 1 ngày). */
export function rangeLabel(range: DateRange): string {
  const last = new Date(range.to.getFullYear(), range.to.getMonth(), range.to.getDate() - 1)
  const f = (d: Date) => d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  return `${f(range.from)} – ${f(last)}`
}

export const reportKey = (range: DateRange) => `${dayKey(startOfDay(range.from))}_${dayKey(startOfDay(range.to))}`
