import { describe, expect, it } from 'vitest'
import {
  BASE_STREAK_FREEZES,
  XP_PER_CARD_REP,
  XP_PER_CHAPTER,
  XP_PER_EXAM_BASE,
  XP_PER_FOCUS_MINUTE,
  computeGamification,
  computeStreakMetrics,
  computeSubjectXp,
  nextCompletedChapters,
} from '@/features/subjects/lib/gamification'

const NOW = new Date(2026, 11, 10, 14, 0) // 10/12/2026

function isoOn(daysAgo: number): string {
  return new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - daysAgo, 10, 0).toISOString()
}

describe('Gamification — XP, Streak & Streak Freezes từ tiến độ học thật', () => {
  it('tính XP môn học từ chương đã học, phút tập trung, thẻ SM-2 đã ôn và lượt thi thử', () => {
    const xp = computeSubjectXp(
      { id: 's1', completedChapters: 3 },
      {
        sessions: [
          { subjectId: 's1', actualMinutes: 50 },
          { subjectId: 's2', actualMinutes: 90 },
        ],
        cards: [
          { subjectId: 's1', repetitions: 4, lastReviewedAt: isoOn(0) },
          { subjectId: 's1', repetitions: 0, lastReviewedAt: isoOn(1) }, // quên vẫn thưởng nỗ lực (+5)
          { subjectId: 's1', repetitions: 0, lastReviewedAt: null }, // thẻ mới chưa ôn -> 0
        ],
        attempts: [{ subjectId: 's1', scorePct: 80 }],
      },
    )
    const expected = 3 * XP_PER_CHAPTER + 50 * XP_PER_FOCUS_MINUTE + 4 * XP_PER_CARD_REP + 5 + (XP_PER_EXAM_BASE + 40)
    expect(xp).toBe(expected)
  })

  it('tính chuỗi ngày học liên tiếp từ nhiều nguồn (focus, SM-2, exam) và giữ chuỗi từ hôm qua nếu hôm nay chưa học', () => {
    const metrics = computeStreakMetrics(
      {
        sessions: [{ startedAt: isoOn(1), actualMinutes: 25 }],
        cards: [{ lastReviewedAt: isoOn(2) }],
        attempts: [{ completedAt: isoOn(3) }],
      },
      NOW,
    )
    expect(metrics.streakCount).toBe(3)
    expect(metrics.streakFreezes).toBe(BASE_STREAK_FREEZES)
    expect(metrics.freezesUsed).toBe(0)
  })

  it('tích lũy thêm lượt đóng băng mỗi 7 ngày học và tự bảo vệ chuỗi khi nghỉ đúng 1 ngày', () => {
    const byDay = new Map<string, number>()
    // Học liên tục hôm nay, nghỉ hôm qua (daysAgo = 1), học liên tiếp từ daysAgo = 2..9 (tổng 9 ngày -> 2 freezes earned)
    byDay.set('2026-12-10', 30)
    for (let d = 2; d <= 9; d++) {
      const date = new Date(2026, 11, 10 - d)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      byDay.set(key, 45)
    }
    const metrics = computeStreakMetrics({ byDay }, NOW)
    expect(metrics.totalActiveDays).toBe(9)
    expect(metrics.freezesUsed).toBe(1) // đã dùng 1 lượt để nối qua ngày 09/12
    expect(metrics.streakCount).toBe(9) // toàn bộ 9 ngày có học được nối chuỗi
    expect(metrics.streakFreezes).toBe(1) // kiếm được 2 (1 gốc + floor(9/7)), đã dùng 1 -> còn 1
  })

  it('computeGamification trả bản đồ XP từng môn + tổng XP và không bao giờ vượt targetChapters khi bấm +1 chương', () => {
    const summary = computeGamification(
      {
        subjects: [
          { id: 's1', completedChapters: 2 },
          { id: 's2', completedChapters: 0 },
        ],
        sessions: [{ subjectId: 's2', startedAt: isoOn(0), actualMinutes: 25 }],
        cards: [],
        attempts: [],
      },
      NOW,
    )
    expect(summary.streakCount).toBe(1)
    expect(summary.subjectXp.get('s1')).toBe(100)
    expect(summary.subjectXp.get('s2')).toBe(50)
    expect(summary.totalXp).toBe(150)

    expect(nextCompletedChapters(4, 5)).toBe(5)
    expect(nextCompletedChapters(5, 5)).toBe(5)
    expect(nextCompletedChapters(9, 5)).toBe(5)
    expect(nextCompletedChapters(0, 0)).toBe(0)
  })
})
