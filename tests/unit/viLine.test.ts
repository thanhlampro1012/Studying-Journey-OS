import { describe, expect, it } from 'vitest'
import { readTaskLine } from '@/features/subjects/lib/quickTask'
import { clashes, nextLesson, readLessonLine, spoken } from '@/features/timetable/lib/timetable'
import { SubjectSchema } from '@/types/domain'

const NOW = new Date(2026, 11, 22, 9, 0) // thứ Ba 22/12/2026
const subject = (id: string, name: string, code: string | null = null, lessons?: unknown) =>
  SubjectSchema.parse({ id, name, code, colorHex: '#0EA5E9', examDate: null, targetChapters: 8, completedChapters: 0, xp: 0, isArchived: false, lessons })
const NET = subject('net', 'Mạng máy tính', 'CS204')
const DSA = subject('dsa', 'Cấu trúc dữ liệu & Giải thuật', 'CS201')
const ENG = subject('eng', 'Tiếng Anh học thuật (IELTS)', 'ENG210')
const ALL = [NET, DSA, ENG]
const read = (text: string) => readTaskLine(text, ALL, NOW)

describe('readTaskLine', () => {
  it('tách tên việc, môn và hạn', () => {
    expect(read('nộp bài lab mạng máy tính thứ 6')).toEqual({ title: 'Nộp bài lab', subjectId: 'net', dueDate: '2026-12-25' })
    expect(read('Đọc slide CTDL mai')).toEqual({ title: 'Đọc slide', subjectId: 'dsa', dueDate: '2026-12-23' })
    expect(read('viết essay tiếng anh trước 2/1')).toEqual({ title: 'Viết essay', subjectId: 'eng', dueDate: '2027-01-02' })
    expect(read('làm đề CS204 thứ hai tuần sau')).toMatchObject({ subjectId: 'net', dueDate: '2026-12-28' })
  })
  it('gõ không dấu vẫn hiểu', () => {
    expect(read('nop bao cao mang chu nhat')).toEqual({ title: 'Nop bao cao', subjectId: 'net', dueDate: '2026-12-27' })
  })
  it('"thứ tự" không phải thứ Tư, "2 tiếng" không phải môn Tiếng Anh', () => {
    expect(read('sắp xếp thứ tự chương 2 tiếng')).toEqual({ title: 'Sắp xếp thứ tự chương 2 tiếng', subjectId: null, dueDate: null })
  })
  it('ngày không có thật thì không đoán bừa', () => {
    expect(read('học bài 31/2')).toMatchObject({ dueDate: null })
  })
  it('chỉ có một môn thì gắn luôn, dòng trống thì bỏ qua', () => {
    expect(readTaskLine('làm bài tập', [NET], NOW)?.subjectId).toBe('net')
    expect(read('   ')).toBeNull()
  })
})

describe('readLessonLine', () => {
  it('đọc nhiều thứ, khung giờ và phòng', () => {
    const r = readLessonLine('thứ 3, thứ 5 7h-9h30 mạng máy tính phòng B4-302', ALL)
    expect(r?.subject?.id).toBe('net')
    expect(r?.lessons).toEqual([
      { day: 2, start: '07:00', end: '09:30', room: 'B4-302' },
      { day: 4, start: '07:00', end: '09:30', room: 'B4-302' },
    ])
  })
  it('thiếu giờ tan thì tính 90 phút, phòng không cần chữ "phòng"', () => {
    expect(readLessonLine('T7 13h30 ielts D305', [subject('i', 'IELTS')])?.lessons).toEqual([{ day: 6, start: '13:30', end: '15:00', room: 'D305' }])
  })
  it('mã môn không bị nhầm thành phòng, môn lạ trả về tên để tạo mới', () => {
    expect(readLessonLine('thứ 2 9h-11h CS204', ALL)).toMatchObject({ subject: { id: 'net' }, lessons: [{ room: '' }] })
    expect(readLessonLine('thứ 2 9h-11h triết học', ALL)).toMatchObject({ subject: null, newName: 'Triết học', problem: null })
  })
  it('báo thiếu thứ hoặc giờ ngược', () => {
    expect(readLessonLine('7h-9h mạng', ALL)?.problem).toBe('day')
    expect(readLessonLine('thứ 2 11h-9h mạng', ALL)?.problem).toBe('time')
  })
})

describe('buổi học trong tuần', () => {
  const net = subject('net', 'Mạng máy tính', 'CS204', [{ day: 2, start: '07:00', end: '09:30', room: '' }])
  const dsa = subject('dsa', 'CTDL', 'CS201', [{ day: 2, start: '09:00', end: '11:00', room: '' }, { day: 5, start: '13:00', end: '15:00', room: '' }])
  it('buổi đang học, rồi buổi kế tiếp', () => {
    expect(nextLesson([net, dsa], NOW)).toMatchObject({ subject: { id: 'net' }, ongoing: true, inDays: 0 })
    expect(nextLesson([net, dsa], new Date(2026, 11, 22, 12))).toMatchObject({ subject: { id: 'dsa' }, ongoing: false, inDays: 3 })
    expect(nextLesson([], NOW)).toBeNull()
  })
  it('hai buổi chồng giờ bị đánh dấu', () => {
    expect([...clashes([net, dsa])].sort()).toEqual(['dsa:0', 'net:0'])
  })
  it('đọc giờ kiểu Việt', () => {
    expect([spoken('07:00'), spoken('13:05')]).toEqual(['7h', '13h05'])
  })
})
