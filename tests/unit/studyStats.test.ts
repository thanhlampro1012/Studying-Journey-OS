import { describe, expect, it } from 'vitest'
import {
  buildHeatmap,
  changePct,
  dayKey,
  dueForecast,
  heatLevel,
  mergeDailyMinutes,
  minutesByDay,
  startOfWeek,
  streaks,
  weeklyWrapUp,
} from '@/features/analytics/lib/studyStats'
import type { FocusSession } from '@/types/domain'

// Thứ Năm 14/01/2027, 10h giờ địa phương
const now = new Date(2027, 0, 14, 10)
const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).toISOString()
const session = (startedAt: string, actualMinutes: number): FocusSession => ({
  id: startedAt, subjectId: null, mode: 'pomodoro', presetName: null, plannedMinutes: actualMinutes, actualMinutes,
  audioMix: null, microLogDone: null, microLogNext: null, startedAt, endedAt: startedAt,
})

describe('heatmap', () => {
  it('gom phút theo ngày địa phương, mức màu theo ngưỡng 25/50/100 phút', () => {
    const byDay = minutesByDay([session(at(2027, 1, 13), 25), session(at(2027, 1, 13, 23), 30), session(at(2027, 1, 12), 10)])
    expect(byDay.get('2027-01-13')).toBe(55)
    expect([0, 10, 25, 49, 50, 99, 100].map(heatLevel)).toEqual([0, 1, 2, 2, 3, 3, 4])
  })

  it('53 cột × 7 ô, cột cuối chứa hôm nay, ô sau hôm nay đánh dấu tương lai', () => {
    const map = buildHeatmap(new Map([['2027-01-14', 60], ['2027-01-11', 20]]), now)
    expect(map.weeks).toHaveLength(53)
    expect(map.weeks.every((w) => w.length === 7)).toBe(true)
    const last = map.weeks[52] ?? []
    expect(last[0]?.date).toBe('2027-01-11') // thứ Hai
    expect(last[3]).toMatchObject({ date: '2027-01-14', minutes: 60, level: 3, future: false })
    expect(last[4]?.future).toBe(true)
    expect(map).toMatchObject({ totalMinutes: 80, activeDays: 2 })
  })

  it('tuần bắt đầu từ thứ Hai, kể cả khi hôm nay là Chủ nhật', () => {
    expect(dayKey(startOfWeek(new Date(2027, 0, 17)))).toBe('2027-01-11')
  })
})

describe('streaks', () => {
  it('chuỗi hiện tại tính cả khi hôm nay chưa học (tính tới hôm qua); chuỗi dài nhất qua mọi thời gian', () => {
    const byDay = new Map([
      ['2027-01-13', 30], ['2027-01-12', 30], ['2027-01-11', 30],
      ['2026-12-01', 10], ['2026-12-02', 10], ['2026-12-03', 10], ['2026-12-04', 10],
    ])
    expect(streaks(byDay, now)).toEqual({ current: 3, longest: 4 })
    expect(streaks(new Map(), now)).toEqual({ current: 0, longest: 0 })
  })
})

describe('dueForecast & weeklyWrapUp', () => {
  it('thẻ quá hạn dồn vào hôm nay; thẻ ngoài 7 ngày không tính', () => {
    const f = dueForecast([{ nextReviewAt: at(2027, 1, 1) }, { nextReviewAt: at(2027, 1, 14, 20) }, { nextReviewAt: at(2027, 1, 16) }, { nextReviewAt: at(2027, 2, 1) }], now)
    expect(f.map((d) => d.count)).toEqual([2, 0, 1, 0, 0, 0, 0])
    expect(f[0]?.date).toBe('2027-01-14')
  })

  it('tuần này (từ thứ Hai) so với tuần trước', () => {
    const w = weeklyWrapUp({ sessions: [session(at(2027, 1, 12), 50), session(at(2027, 1, 6), 25)], attempts: [], mistakes: [], problems: [] }, now)
    expect(w.weekStart).toBe('2027-01-11')
    expect(w.thisWeek).toMatchObject({ minutes: 50, sessions: 1, avgScore: null })
    expect(w.lastWeek.minutes).toBe(25)
    expect(changePct(50, 25)).toBe(100)
    expect(changePct(5, 0)).toBeNull()
  })
})

describe('mergeDailyMinutes — RPC (lịch sử) + phiên gần đây', () => {
  it('trước mốc lấy từ server, từ mốc trở đi lấy từ client; không cộng trùng', () => {
    const remote = new Map([
      ['2026-11-20', 30],
      ['2026-11-22', 40], // server cũng có ngày này nhưng thiếu phiên offline chưa gửi
    ])
    const recent = new Map([
      ['2026-11-22', 65],
      ['2026-11-23', 25],
    ])
    expect(Object.fromEntries(mergeDailyMinutes(remote, recent, '2026-11-22'))).toEqual({
      '2026-11-20': 30,
      '2026-11-22': 65,
      '2026-11-23': 25,
    })
  })

  it('phiên client cũ hơn mốc bị bỏ (server đã có, tránh cộng 2 lần)', () => {
    const merged = mergeDailyMinutes(new Map([['2026-11-01', 10]]), new Map([['2026-11-01', 10]]), '2026-11-10')
    expect(merged.get('2026-11-01')).toBe(10)
  })
})
