import { describe, expect, it } from 'vitest'
import { buildWrapupCard, fitText, isGoodWeek, slipLines, formatDuration, peakHours, wrapupFileName, type WrapupInput } from '@/features/analytics/lib/wrapupCard'
import type { FocusSession, Mistake } from '@/types/domain'

// Thứ Năm 10/12/2026, 15:00 giờ địa phương -> tuần này bắt đầu Thứ Hai 07/12
const NOW = new Date(2026, 11, 10, 15, 0)
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString()

function session(day: number, hour: number, minutes: number, subjectId: string | null = 'sub_net'): FocusSession {
  return {
    id: `s_${day}_${hour}`,
    subjectId,
    mode: 'pomodoro',
    presetName: null,
    plannedMinutes: minutes,
    actualMinutes: minutes,
    audioMix: null,
    microLogDone: null,
    microLogNext: null,
    startedAt: at(day, hour),
    endedAt: at(day, hour),
  } as FocusSession
}

const mistake = (day: number, mastered: boolean) => ({ id: `m${day}${mastered}`, createdAt: at(day, 9), mastered }) as Mistake

const base: WrapupInput = {
  sessions: [],
  attempts: [],
  mistakes: [],
  problems: [],
  cards: [],
  subjects: [
    { id: 'sub_net', name: 'Mạng máy tính', colorHex: '#0ea5e9' },
    { id: 'sub_dsa', name: 'Cấu trúc dữ liệu & Giải thuật', colorHex: '#6366f1' },
  ],
}

describe('Ảnh tổng kết tuần — số liệu', () => {
  it('chỉ tính phiên trong tuần (thứ Hai -> Chủ Nhật), chia đúng theo ngày; so với tuần trước', () => {
    const card = buildWrapupCard(
      {
        ...base,
        sessions: [
          session(7, 20, 50), // T2 tuần này
          session(9, 21, 25), // T4
          session(9, 8, 30, 'sub_dsa'), // T4
          session(6, 20, 60), // CN tuần trước -> chỉ dùng để so sánh
        ],
      },
      NOW,
    )
    expect(card.weekKey).toBe('2026-12-07')
    expect(card.rangeLabel).toBe('07/12 đến 13/12/2026')
    expect(card.totalMinutes).toBe(105)
    expect(card.days.map((d) => d.minutes)).toEqual([50, 0, 55, 0, 0, 0, 0])
    expect(card.deltaPct).toBe(75) // 105 so với 60
    expect(card.activeDays).toBe(2)
    expect(card.topSubject).toMatchObject({ name: 'Mạng máy tính', minutes: 75 })
    expect(card.topSubject?.share).toBeCloseTo(75 / 105)
  })

  it('tuần trước (weekOffset = -1) dịch đúng 7 ngày', () => {
    // ngày 0 của tháng 12 = 30/11 (Date tự lùi tháng)
    const card = buildWrapupCard({ ...base, sessions: [session(6, 20, 60), session(0, 9, 40)] }, NOW, -1)
    expect(card.rangeLabel).toBe('30/11 đến 06/12/2026')
    expect(card.totalMinutes).toBe(100)
    expect(card.days[0]?.minutes).toBe(40)
    expect(card.days[6]?.minutes).toBe(60)
  })

  it('tuần trống: 0 phút, không có môn nổi bật, không có khung giờ, không chia cho 0', () => {
    const card = buildWrapupCard(base, NOW)
    expect(card.totalMinutes).toBe(0)
    expect(card.topSubject).toBeNull()
    expect(card.peakWindow).toBeNull()
    expect(card.deltaPct).toBeNull()
  })

  it('lỗi sai: đếm lỗi MỚI trong tuần, còn "đã thành thạo" là tổng', () => {
    const card = buildWrapupCard({ ...base, mistakes: [mistake(8, false), mistake(9, true), mistake(1, true)] }, NOW)
    expect(card.newMistakes).toBe(2)
    expect(card.masteredMistakes).toBe(2)
  })

  it('khung 2 giờ hiệu quả nhất theo tổng phút; hòa thì lấy khung sớm hơn', () => {
    expect(peakHours([session(7, 20, 50), session(8, 21, 50), session(8, 8, 60)])).toEqual({ from: 20, to: 22 })
    expect(peakHours([session(7, 8, 30), session(7, 14, 30)])).toEqual({ from: 8, to: 10 })
    expect(peakHours([])).toBeNull()
  })
})

describe('Ảnh tổng kết tuần — định dạng', () => {
  it('thời lượng kiểu Việt Nam', () => {
    expect(formatDuration(45)).toBe('45 phút')
    expect(formatDuration(60)).toBe('1 giờ')
    expect(formatDuration(750)).toBe('12 giờ rưỡi')
    expect(formatDuration(72)).toBe('1 giờ 12 phút')
  })

  it('cắt chữ vừa khung, thêm dấu "…" (đo bằng hàm giả: mỗi ký tự rộng 10)', () => {
    const measure = (s: string) => s.length * 10
    expect(fitText('Ngắn', 100, measure)).toBe('Ngắn')
    const cut = fitText('Cấu trúc dữ liệu & Giải thuật', 120, measure)
    expect(cut.endsWith('…')).toBe(true)
    expect(measure(cut)).toBeLessThanOrEqual(120)
    expect(cut).toBe('Cấu trúc dữ…')
  })

  it('tên file theo thứ Hai đầu tuần', () => {
    expect(wrapupFileName({ weekKey: '2026-12-07' })).toBe('phieu-be-ngoan-2026-12-07.png')
  })
})

describe('Phiếu bé ngoan', () => {
  it('học đủ 5 ngày mới được phiếu', () => {
    const week = (days: number[]) => buildWrapupCard({ ...base, sessions: days.map((d) => session(d, 20, 30)) }, new Date(2026, 11, 13, 22, 0))
    expect(isGoodWeek(week([7, 8, 9, 10]))).toBe(false)
    expect(isGoodWeek(week([7, 8, 9, 10, 12]))).toBe(true)
  })
  it('chỉ kể những gì tuần đó có làm', () => {
    expect(slipLines(buildWrapupCard(base, NOW))).toEqual(['Tuần này chưa có buổi tự học nào.'])
    expect(slipLines(buildWrapupCard({ ...base, sessions: [session(7, 20, 50), session(9, 20, 40)], mistakes: [mistake(8, false)] }, NOW))).toEqual([
      'Tự học 2 ngày, tổng 1 giờ rưỡi.',
      'Học nhiều nhất môn Mạng máy tính.',
      'Hay ngồi vào bàn từ 20h đến 22h.',
      'Trong tuần đã ghi lại 1 lỗi sai.',
    ])
  })
})
