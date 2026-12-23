import { describe, expect, it } from 'vitest'
import { computeDailyPace, paceMessage } from '@/features/subjects/lib/dailyPacer'

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9)
const subject = (completed: number, target: number, examDate: string | null) => ({
  completedChapters: completed,
  targetChapters: target,
  examDate,
})

describe('computeDailyPace', () => {
  it('chia đều chương còn lại cho số ngày học (đã trừ 2 ngày ôn tổng)', () => {
    // Thi 11/01, hôm nay 01/01 -> còn 10 ngày, trừ 2 ngày ôn = 8 ngày học, còn 4 chương
    const pace = computeDailyPace(subject(6, 10, '2027-01-11'), at(2027, 1, 1))
    expect(pace).toMatchObject({ status: 'on_track', chaptersLeft: 4, studyDaysLeft: 8, chaptersPerDay: 0.5, todayTarget: 1 })
    expect(paceMessage(pace)).toBe('Cứ 2 ngày học 1 chương là kịp.')
  })

  it('lỡ nghỉ 1 ngày: phần thiếu tự dàn đều cho các ngày còn lại', () => {
    const before = computeDailyPace(subject(0, 9, '2027-01-11'), at(2027, 1, 2)) // 9 chương / 7 ngày
    const skipped = computeDailyPace(subject(0, 9, '2027-01-11'), at(2027, 1, 3)) // nghỉ 1 hôm: 9 / 6
    expect(before.chaptersPerDay).toBeCloseTo(9 / 7)
    expect(skipped.chaptersPerDay).toBe(1.5)
    expect(skipped.todayTarget).toBe(2)
  })

  it('cảnh báo quá tải khi phải học > 1.5 chương/ngày', () => {
    const pace = computeDailyPace(subject(0, 10, '2027-01-07'), at(2027, 1, 1)) // 10 / 4
    expect(pace).toMatchObject({ status: 'heavy', todayTarget: 3 })
    expect(paceMessage(pace)).toBe('Hơi gấp. Còn 10 chương trong 4 ngày, hôm nay nên học 3 chương.')
  })

  it('định mức nguyên vừa khít không bị làm tròn lên thừa', () => {
    expect(computeDailyPace(subject(0, 6, '2027-01-11'), at(2027, 1, 3)).todayTarget).toBe(1) // 6 / 6
    expect(computeDailyPace(subject(0, 12, '2027-01-11'), at(2027, 1, 3)).todayTarget).toBe(2) // 12 / 6
  })

  it('vào giai đoạn ôn tổng mà còn chương', () => {
    const pace = computeDailyPace(subject(5, 7, '2027-01-03'), at(2027, 1, 1))
    expect(pace).toMatchObject({ status: 'review', todayTarget: 2, studyDaysLeft: 0 })
  })

  it.each([
    [subject(3, 5, null), 'no_exam'],
    [subject(5, 5, null), 'done'],
    [subject(5, 5, '2027-02-01'), 'done'],
    [subject(9, 5, '2027-02-01'), 'done'], // nhập completed > target
    [subject(1, 5, '2026-12-01'), 'past'],
  ] as const)('%o -> %s', (s, status) => {
    expect(computeDailyPace(s, at(2027, 1, 1)).status).toBe(status)
  })

  it('reviewDays tùy chỉnh', () => {
    expect(computeDailyPace(subject(0, 5, '2027-01-11'), at(2027, 1, 1), 0).studyDaysLeft).toBe(10)
  })
})
