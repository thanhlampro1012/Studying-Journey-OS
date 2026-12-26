import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import rawSeed from '@contracts/demo_seed_data.json'
import { parseIcsTimetable } from '@/features/timetable/lib/icsParser'
import {
  findNextClassSlot,
  formatNextClassLabel,
  jsDayToIsoDay,
  sortTimetableSlots,
} from '@/features/timetable/lib/timetable'
import { StudyOSGuestDb } from '@/lib/dexieDb'
import { LocalGuestRepository } from '@/repositories/LocalGuestRepository'
import type { TimetableSlot } from '@/types/domain'
import { parseDemoSeed } from '@/types/seed'

const SLOTS: TimetableSlot[] = [
  { id: 't1', subjectId: 's_dsa', title: 'DSA', dayOfWeek: 1, startTime: '07:30', endTime: '09:30', room: 'B4-201', note: null },
  { id: 't2', subjectId: 's_net', title: 'Mạng máy tính', dayOfWeek: 1, startTime: '13:30', endTime: '15:30', room: 'A2-101', note: null },
  { id: 't3', subjectId: 's_math', title: 'Xác suất', dayOfWeek: 3, startTime: '08:00', endTime: '10:00', room: null, note: null },
]

describe('Thời khóa biểu tuần — tìm tiết tiếp theo', () => {
  it('chuyển đúng Date.getDay() sang ISO (T2 = 1 .. CN = 7) và sắp theo thứ + giờ', () => {
    expect(jsDayToIsoDay(0)).toBe(7)
    expect(jsDayToIsoDay(1)).toBe(1)
    expect(jsDayToIsoDay(6)).toBe(6)
    const [s1, s2, s3] = SLOTS
    if (!s1 || !s2 || !s3) throw new Error('Thiếu dữ liệu test')
    expect(sortTimetableSlots([s3, s2, s1]).map((s) => s.id)).toEqual(['t1', 't2', 't3'])
  })

  it('nhận diện tiết đang diễn ra, tiết sắp tới trong ngày và tiết tuần sau', () => {
    // Thứ 2 08:15 -> đang học t1
    const ongoing = findNextClassSlot(SLOTS, new Date(2026, 11, 7, 8, 15))
    if (!ongoing) throw new Error('Kỳ vọng tìm thấy tiết đang diễn ra')
    expect(ongoing.slot.id).toBe('t1')
    expect(ongoing.status).toBe('ongoing')
    expect(formatNextClassLabel(ongoing)).toBe('Đang diễn ra')

    // Thứ 2 12:45 -> còn 45 phút tới t2
    const laterToday = findNextClassSlot(SLOTS, new Date(2026, 11, 7, 12, 45))
    if (!laterToday) throw new Error('Kỳ vọng tìm thấy tiết trong ngày')
    expect(laterToday.slot.id).toBe('t2')
    expect(laterToday.status).toBe('today')
    expect(laterToday.startsInMinutes).toBe(45)
    expect(formatNextClassLabel(laterToday)).toBe('Còn 45 phút')

    // Chủ nhật 20:00 -> ngày mai Thứ 2 07:30 (t1)
    const tomorrow = findNextClassSlot(SLOTS, new Date(2026, 11, 6, 20, 0))
    if (!tomorrow) throw new Error('Kỳ vọng tìm thấy tiết ngày mai')
    expect(tomorrow.slot.id).toBe('t1')
    expect(tomorrow.dayOffset).toBe(1)
    expect(formatNextClassLabel(tomorrow)).toBe('Ngày mai · 07:30')

    expect(findNextClassSlot([], new Date())).toBeNull()
  })
})

describe('parseIcsTimetable — nhập lịch .ics RFC 5545', () => {
  it('phân tích VEVENT, gộp dòng gấp, mở rộng RRULE BYDAY và tự khớp subjectId không dấu', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'SUMMARY:CS201 - Cau truc du lieu',
      '  va Giai thuat',
      'DTSTART;TZID=Asia/Ho_Chi_Minh:20261207T073000',
      'DTEND;TZID=Asia/Ho_Chi_Minh:20261207T093000',
      'RRULE:FREQ=WEEKLY;BYDAY=MO,TH',
      'LOCATION:Phong B4\\, tang 2',
      'DESCRIPTION:Mang laptop\\nNop bai lab',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'SUMMARY:Tiết lỗi giờ',
      'DTSTART:20261208T100000',
      'DTEND:20261208T090000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')

    let seq = 0
    const subjects = [{ id: 'sub_dsa', code: 'CS201', name: 'Cấu trúc dữ liệu & Giải thuật' }]
    const result = parseIcsTimetable(ics, subjects, () => `slot_${++seq}`)

    expect(result.slots).toHaveLength(2)
    expect(result.slots.map((s) => s.dayOfWeek)).toEqual([1, 4])
    expect(result.slots[0]).toMatchObject({
      subjectId: 'sub_dsa',
      title: 'CS201 - Cau truc du lieu va Giai thuat',
      startTime: '07:30',
      endTime: '09:30',
      room: 'Phong B4, tang 2',
      note: 'Mang laptop\nNop bai lab',
    })
    expect(result.warnings).toHaveLength(1)
  })
})

describe('LocalGuestRepository.timetable — lưu & sao lưu Dexie', () => {
  let db: StudyOSGuestDb
  let n = 0

  beforeEach(() => {
    db = new StudyOSGuestDb(`test-tt-${++n}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('thêm, sửa, xóa và xuất/khôi phục thời khóa biểu trong Personal Mode', async () => {
    const repo = new LocalGuestRepository({
      db,
      mode: 'personal',
      loadSeed: vi.fn(async () => parseDemoSeed(rawSeed)),
    })
    const [s1, s2, s3] = SLOTS
    if (!s1 || !s2 || !s3) throw new Error('Thiếu dữ liệu test')
    await repo.timetable.save(s1, true)
    await repo.timetable.saveMany([s2, s3])
    expect((await repo.timetable.list()).map((s) => s.id)).toEqual(['t1', 't2', 't3'])

    const exported = await repo.exportData()
    expect(exported.timetableSlots).toHaveLength(3)

    await repo.timetable.remove('t2')
    expect((await repo.timetable.list()).map((s) => s.id)).toEqual(['t1', 't3'])

    await repo.restoreData(exported)
    expect((await repo.timetable.list()).map((s) => s.id)).toEqual(['t1', 't2', 't3'])
  })
})
