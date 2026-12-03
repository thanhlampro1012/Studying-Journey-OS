import { describe, expect, it } from 'vitest'
import rawSeed from '@contracts/demo_seed_data.json'
import rawDeck from '@contracts/sample_deck_networks.json'
import { mulberry32 } from '@/lib/random'
import { DEMO_HISTORY_DAYS } from '@/repositories/guest/demoHistory'
import { buildDemoSeed } from '@/repositories/guest/demoSeed'
import { FocusSessionSchema } from '@/types/domain'
import { ExamAttemptSchema } from '@/types/exam'

const now = new Date(2027, 0, 15, 10)

describe('Lịch sử học mẫu (Demo)', () => {
  it('xác định: cùng ngày mở Demo -> cùng dữ liệu', () => {
    const a = buildDemoSeed(rawSeed, rawDeck, now)
    const b = buildDemoSeed(rawSeed, rawDeck, now)
    expect(a.focusSessions).toEqual(b.focusSessions)
    expect(a.examAttempts).toEqual(b.examAttempts)
    expect(mulberry32(1)()).toBe(mulberry32(1)())
  })

  it('phiên tập trung hợp lệ, nằm trong 120 ngày trước hôm nay, có đợt nghỉ giữa kỳ', () => {
    const { focusSessions, subjects } = buildDemoSeed(rawSeed, rawDeck, now)
    expect(focusSessions.length).toBeGreaterThan(60)
    const earliest = new Date(2027, 0, 15 - DEMO_HISTORY_DAYS).getTime()
    const todayStart = new Date(2027, 0, 15).getTime()
    for (const s of focusSessions) {
      expect(FocusSessionSchema.safeParse(s).success).toBe(true)
      const t = new Date(s.startedAt).getTime()
      expect(t).toBeGreaterThanOrEqual(earliest)
      expect(t).toBeLessThan(todayStart)
      expect(subjects.some((sub) => sub.id === s.subjectId)).toBe(true)
    }
    const breakStart = new Date(2027, 0, 15 - 61).getTime()
    const breakEnd = new Date(2027, 0, 15 - 54).getTime()
    expect(focusSessions.some((s) => new Date(s.startedAt).getTime() >= breakStart && new Date(s.startedAt).getTime() < breakEnd)).toBe(false)
  })

  it('2 lượt thi mẫu chấm bằng hàm chấm thật: 50% rồi tiến bộ lên 75%', () => {
    const { examAttempts } = buildDemoSeed(rawSeed, rawDeck, now)
    expect(examAttempts.map((a) => a.scorePct)).toEqual([50, 75])
    for (const a of examAttempts) expect(ExamAttemptSchema.safeParse(a).success).toBe(true)
    expect(new Date(examAttempts[1]?.completedAt ?? 0).getTime()).toBeLessThan(now.getTime())
  })
})
