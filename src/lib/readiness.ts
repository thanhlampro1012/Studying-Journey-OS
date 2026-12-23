/**
 * Predictive Readiness Score (0–100) — "đã sẵn sàng đi thi môn này chưa?".
 *
 *   Readiness = 0.35 × Độ phủ chương + 0.40 × Điểm thi thử (có trọng số thời gian) + 0.25 × Độ vững thẻ SM-2
 *
 * - Điểm thi thử giảm trọng số theo tuổi (bán rã EXAM_HALF_LIFE_DAYS): đề làm hôm qua nói lên trình độ
 *   hiện tại nhiều hơn đề làm cách đây một tháng.
 * - Độ vững thẻ = khoảng ôn SM-2 hiện tại so với MATURE_INTERVAL_DAYS (thẻ ôn cách >= 21 ngày coi như đã nhớ lâu).
 * - Khi thiếu dữ liệu, hiển thị từng thành phần đã biết và chờ đủ dữ liệu mới tính điểm tổng.
 * Hàm thuần: không đọc đồng hồ hệ thống (nhận `now`), dễ test.
 */
import type { ReviewCard } from '@/types/cards'
import type { Subject } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'

export const READINESS_WEIGHTS = { coverage: 0.35, exam: 0.4, stability: 0.25 } as const
export const EXAM_HALF_LIFE_DAYS = 10
export const MATURE_INTERVAL_DAYS = 21

export type ReadinessPart = keyof typeof READINESS_WEIGHTS
export type ReadinessLevel = 'low' | 'medium' | 'high'

export interface Readiness {
  /** 0–100, đã làm tròn. */
  score: number | null
  level: ReadinessLevel | null
  /** Giá trị từng thành phần 0–1; null = chưa có dữ liệu. */
  parts: { coverage: number | null; exam: number | null; stability: number | null }
  missing: ReadinessPart[]
  /** Thành phần kéo điểm xuống nhiều nhất -> lời khuyên cụ thể. */
  weakest: ReadinessPart
  advice: string
  /** Số ngày tới thi (null nếu chưa có lịch). */
  daysLeft: number | null
}

const DAY_MS = 86_400_000
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** Trung bình điểm thi thử, mỗi lượt nặng 0.5^(tuổi / bán rã). */
export function timeWeightedExamScore(attempts: readonly Pick<ExamAttempt, 'scorePct' | 'completedAt'>[], now: Date): number | null {
  if (attempts.length === 0) return null
  let sum = 0
  let weights = 0
  for (const a of attempts) {
    const ageDays = Math.max(0, (now.getTime() - new Date(a.completedAt).getTime()) / DAY_MS)
    const w = 0.5 ** (ageDays / EXAM_HALF_LIFE_DAYS)
    sum += w * (a.scorePct / 100)
    weights += w
  }
  return weights > 0 ? clamp01(sum / weights) : null
}

/** Độ vững trung bình của bộ thẻ: min(1, khoảng ôn / 21 ngày). */
export function cardStability(cards: readonly Pick<ReviewCard, 'intervalDays'>[]): number | null {
  if (cards.length === 0) return null
  return cards.reduce((s, c) => s + clamp01(c.intervalDays / MATURE_INTERVAL_DAYS), 0) / cards.length
}

export function daysUntil(examDate: string | null, now: Date): number | null {
  if (!examDate) return null
  const [y, m, d] = examDate.split('-').map(Number)
  if (!y || !m || !d) return null
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((Date.UTC(y, m - 1, d) - today) / DAY_MS)
}

export const levelOf = (score: number): ReadinessLevel => (score >= 75 ? 'high' : score >= 50 ? 'medium' : 'low')

export const READINESS_LABEL: Record<ReadinessPart, string> = {
  coverage: 'Độ phủ chương',
  exam: 'Điểm thi thử',
  stability: 'Độ vững thẻ ôn',
}

function adviceFor(part: ReadinessPart, subject: Subject, parts: Readiness['parts']): string {
  switch (part) {
    case 'coverage': {
      const left = Math.max(0, subject.targetChapters - subject.completedChapters)
      return left > 0 ? `Còn ${left} chương chưa học — ưu tiên học tiếp chương mới.` : 'Đã học hết chương — chuyển sang luyện đề.'
    }
    case 'exam':
      return parts.exam === null
        ? 'Chưa thi thử môn này — làm một đề để đo đúng sức mình.'
        : `Điểm thi thử gần đây khoảng ${Math.round(parts.exam * 100)}% — làm lại đề và xử lý các câu sai.`
    case 'stability':
      return parts.stability === null
        ? 'Chưa có thẻ ôn cho môn này — tạo thẻ từ tài liệu (Alt+N) hoặc từ lỗi sai.'
        : 'Thẻ ôn còn mới, chưa vững — ôn đều các thẻ đến hạn mỗi ngày.'
  }
}

export function computeReadiness(
  subject: Subject,
  attempts: readonly Pick<ExamAttempt, 'scorePct' | 'completedAt'>[],
  cards: readonly Pick<ReviewCard, 'intervalDays'>[],
  now: Date,
): Readiness {
  const parts = {
    coverage: subject.targetChapters ? clamp01(subject.completedChapters / subject.targetChapters) : null,
    exam: timeWeightedExamScore(attempts, now),
    stability: cardStability(cards),
  }
  const value = (p: ReadinessPart) => parts[p] ?? 0
  const keys = (Object.keys(READINESS_WEIGHTS) as ReadinessPart[]).filter((p) => p !== 'coverage' || subject.targetChapters > 0)
  const weight = keys.reduce((sum, p) => sum + READINESS_WEIGHTS[p], 0)
  const missing = keys.filter((p) => parts[p] === null)
  const raw = keys.reduce((s, p) => s + READINESS_WEIGHTS[p] * value(p), 0)
  const score = missing.length ? null : Math.round(raw * 100 / weight)
  // Thành phần "mất" nhiều điểm nhất = trọng số × phần còn thiếu
  const weakest = keys.reduce((a, b) => (READINESS_WEIGHTS[b] * (1 - value(b)) > READINESS_WEIGHTS[a] * (1 - value(a)) ? b : a))
  return {
    score,
    level: score === null ? null : levelOf(score),
    parts,
    missing,
    weakest,
    advice: adviceFor(weakest, subject, parts),
    daysLeft: daysUntil(subject.examDate, now),
  }
}
