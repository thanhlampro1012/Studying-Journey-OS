import { describe, expect, it } from 'vitest'
import { cardStability, computeReadiness, daysUntil, levelOf, timeWeightedExamScore } from '@/lib/readiness'
import type { Subject } from '@/types/domain'

const now = new Date('2027-01-01T08:00:00Z')
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString()
const subject = (over: Partial<Subject> = {}): Subject => ({
  id: 's1', code: 'CS204', name: 'Mạng máy tính', colorHex: '#0EA5E9', examDate: '2027-01-11',
  targetChapters: 10, completedChapters: 5, xp: 0, isArchived: false, ...over,
})

describe('timeWeightedExamScore', () => {
  it('lượt thi mới nặng hơn: 1 lượt 40% cách 20 ngày + 1 lượt 80% hôm nay -> nghiêng về 80%', () => {
    // trọng số 0.25 và 1 -> (0.25*0.4 + 1*0.8) / 1.25 = 0.72
    expect(timeWeightedExamScore([{ scorePct: 40, completedAt: daysAgo(20) }, { scorePct: 80, completedAt: daysAgo(0) }], now)).toBeCloseTo(0.72)
  })

  it('chưa thi -> null; lượt thi "ở tương lai" (lệch đồng hồ) không được nặng hơn 1', () => {
    expect(timeWeightedExamScore([], now)).toBeNull()
    expect(timeWeightedExamScore([{ scorePct: 50, completedAt: daysAgo(-3) }], now)).toBeCloseTo(0.5)
  })
})

describe('cardStability', () => {
  it('khoảng ôn / 21 ngày, tối đa 1', () => {
    expect(cardStability([{ intervalDays: 0 }, { intervalDays: 21 }, { intervalDays: 400 }])).toBeCloseTo(2 / 3)
    expect(cardStability([])).toBeNull()
  })
})

describe('computeReadiness', () => {
  it('đủ dữ liệu: 0.35×0.5 + 0.40×0.9 + 0.25×(6/21) = 60.6 -> 61, mức trung bình', () => {
    const r = computeReadiness(subject(), [{ scorePct: 90, completedAt: daysAgo(0) }], [{ intervalDays: 6 }], now)
    expect(r.score).toBe(61)
    expect(r.level).toBe('medium')
    expect(r.missing).toEqual([])
    expect(r.daysLeft).toBe(10)
  })

  it('thiếu dữ liệu thì ẩn điểm tổng và được báo rõ; lời khuyên nhắm vào phần mất điểm nhiều nhất', () => {
    const r = computeReadiness(subject({ completedChapters: 10 }), [], [], now)
    expect(r.score).toBeNull()
    expect(r.level).toBeNull()
    expect(r.missing).toEqual(['exam', 'stability'])
    expect(r.weakest).toBe('exam')
    expect(r.advice).toContain('Chưa thi thử')
  })

  it('học hết, thi tốt, thẻ vững -> 100, mức cao', () => {
    const r = computeReadiness(subject({ completedChapters: 12 }), [{ scorePct: 100, completedAt: daysAgo(1) }], [{ intervalDays: 30 }], now)
    expect(r.score).toBe(100)
    expect(r.level).toBe('high')
  })

  it('môn theo dự án tính theo điểm thi và thẻ ôn khi có đủ cả hai', () => {
    const project = subject({ targetChapters: 0, completedChapters: 0 })
    const r = computeReadiness(project, [{ scorePct: 50, completedAt: daysAgo(1) }], [{ intervalDays: 21 }], now)
    expect(r.parts.coverage).toBeNull()
    expect(r.score).toBe(69)
    expect(computeReadiness(project, [], [], now).missing).toEqual(['exam', 'stability'])
  })

  it('mốc phân mức và số ngày tới thi', () => {
    expect([levelOf(49), levelOf(50), levelOf(74), levelOf(75)]).toEqual(['low', 'medium', 'medium', 'high'])
    expect(daysUntil(null, now)).toBeNull()
    expect(daysUntil('2026-12-31', now)).toBe(-1)
  })
})
