import { describe, expect, it } from 'vitest'
import { exportIcsTimetable } from '@/features/timetable/lib/icsExporter'
import { parseIcsTimetable } from '@/features/timetable/lib/icsParser'
import type { TimetableSlot } from '@/types/domain'

describe('exportIcsTimetable (RFC 5545)', () => {
  it('xuất đúng chuẩn RFC 5545, escape ký tự đặc biệt và round-trip khớp parseIcsTimetable', () => {
    const slots: TimetableSlot[] = [
      {
        id: 'slot-1',
        subjectId: 'sub-1',
        title: 'Giải tích 1; Nhóm A, B',
        dayOfWeek: 1,
        startTime: '07:30',
        endTime: '09:15',
        room: 'A1-204, Cơ sở 1',
        note: 'Mang máy tính\nÔn chương 2',
      },
      {
        id: 'slot-2',
        subjectId: null,
        title: 'Tự học tiếng Anh',
        dayOfWeek: 5,
        startTime: '19:00',
        endTime: '20:30',
        room: '',
        note: '',
      },
    ]
    const subjects = [{ id: 'sub-1', code: 'MATH101', name: 'Giải tích 1' }]
    const ics = exportIcsTimetable(slots, subjects, new Date('2026-12-28T02:00:00Z'))

    expect(ics).toContain('BEGIN:VCALENDAR\r\n')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO\r\n')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR\r\n')
    expect(ics).toContain('SUMMARY:[MATH101] Giải tích 1\\; Nhóm A\\, B\r\n')
    expect(ics).toContain('LOCATION:A1-204\\, Cơ sở 1\r\n')
    expect(ics).toContain('DESCRIPTION:Mang máy tính\\nÔn chương 2\r\n')

    const parsed = parseIcsTimetable(ics, subjects)
    expect(parsed.slots).toHaveLength(2)
    expect(parsed.slots[0]?.dayOfWeek).toBe(1)
    expect(parsed.slots[0]?.startTime).toBe('07:30')
    expect(parsed.slots[0]?.endTime).toBe('09:15')
    expect(parsed.slots[0]?.subjectId).toBe('sub-1')
    expect(parsed.slots[0]?.room).toBe('A1-204, Cơ sở 1')
    expect(parsed.slots[1]?.dayOfWeek).toBe(5)
    expect(parsed.slots[1]?.title).toBe('Tự học tiếng Anh')
  })
})
