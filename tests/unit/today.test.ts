import { describe, expect, it } from 'vitest'
import { dueLabel, pageDate, planToday } from '@/features/subjects/lib/today'
import { sessionTime } from '@/features/focus-studio/RecentSessions'
import { clashes, dayLanes, hourSpan } from '@/features/timetable/lib/timetable'
import { drumBeats } from '@/lib/audioEngine'
import { keepExamsAhead } from '@/repositories/guest/demoSeed'
import { SubjectSchema, type Lesson, type StudyTask, type Subject } from '@/types/domain'

const NOW = new Date(2026, 11, 22, 9, 0) // Thứ Ba
const subject = (id: string, over: Partial<Subject> = {}): Subject =>
  SubjectSchema.parse({ id, name: id, code: null, colorHex: '#2F5D9B', examDate: null, targetChapters: 10, completedChapters: 0, xp: 0, isArchived: false, ...over })
const task = (id: string, dueDate: string, over: Partial<StudyTask> = {}): StudyTask => ({ id, subjectId: 'a', title: id, dueDate, done: false, ...over })
const lesson = (day: number, start: string, end: string): Lesson => ({ day, start, end, room: '' })

describe('trang hôm nay', () => {
  it('chỉ nhắc 2 môn gấp nhất khi nhịp còn thong thả', () => {
    const subjects = ['2027-03-01', '2027-01-20', '2027-02-10', '2027-01-30'].map((examDate, i) => subject(`m${i}`, { examDate }))
    expect(planToday(subjects, [], NOW).chapters.map((c) => c.subject.id)).toEqual(['m1', 'm3'])
  })
  it('môn cần từ 1 chương mỗi ngày thì nhắc hết', () => {
    const subjects = ['a', 'b', 'c'].map((id) => subject(id, { examDate: '2027-01-02' }))
    expect(planToday(subjects, [], NOW).chapters).toHaveLength(3)
  })
  it('đầu việc: bỏ việc đã xong và việc còn xa, xếp gần nhất trước', () => {
    const tasks = [task('xa', '2027-02-01'), task('mai', '2026-12-23'), task('trễ', '2026-12-20'), task('xong', '2026-12-22', { done: true })]
    expect(planToday([subject('a')], tasks, NOW).tasks.map((t) => t.task.id)).toEqual(['trễ', 'mai'])
  })
  it('đọc hạn nộp như người nói', () => {
    expect(dueLabel('2026-12-20', NOW)).toBe('trễ 2 ngày')
    expect(dueLabel('2026-12-22', NOW)).toBe('hôm nay')
    expect(dueLabel('2026-12-23', NOW)).toBe('mai')
    expect(dueLabel('2026-12-25', NOW)).toBe('thứ Sáu 25/12')
    expect(dueLabel('2027-01-09', NOW)).toBe('9/1/2027')
  })
  it('dòng ngày đầu trang vở', () => {
    expect(pageDate(NOW)).toBe('Thứ Ba, ngày 22 tháng 12 năm 2026')
    expect(pageDate(new Date(2026, 11, 20))).toBe('Chủ nhật, ngày 20 tháng 12 năm 2026')
  })
  it('giờ của buổi vừa học', () => {
    expect(sessionTime(new Date(2026, 11, 22, 7, 0).toISOString(), NOW)).toBe('Hôm nay 7h')
    expect(sessionTime(new Date(2026, 11, 21, 20, 5).toISOString(), NOW)).toBe('Hôm qua 20h05')
    expect(sessionTime(new Date(2026, 11, 18, 21, 30).toISOString(), NOW)).toBe('18/12 21h30')
  })
})

describe('bảng thời khoá biểu', () => {
  it('nới khung giờ khi có buổi sớm hoặc muộn', () => {
    expect(hourSpan([])).toEqual({ from: 7, to: 17 })
    expect(hourSpan([subject('a', { lessons: [lesson(1, '06:30', '08:00'), lesson(2, '18:00', '20:15')] })])).toEqual({ from: 6, to: 21 })
  })
  it('chia làn cho buổi trùng giờ, buổi rời thì chiếm cả cột', () => {
    const subjects = [subject('a', { lessons: [lesson(1, '07:00', '09:00'), lesson(1, '13:00', '14:00')] }), subject('b', { lessons: [lesson(1, '08:00', '10:00')] })]
    expect(dayLanes(subjects, 1).map((x) => [x.placed.subject.id, x.lane, x.lanes])).toEqual([['a', 0, 2], ['b', 1, 2], ['a', 0, 1]])
    expect([...clashes(subjects)]).toEqual(['a:0', 'b:0'])
  })
})

describe('sổ mẫu và trống trường', () => {
  it('qua ngày thi thì dời cả lượt theo tuần, giữ nguyên thứ trong tuần và khoảng cách', () => {
    const subjects = [subject('a', { examDate: '2027-01-08' }), subject('b', { examDate: '2027-01-12' }), subject('c')]
    expect(keepExamsAhead(subjects, NOW).map((s) => s.examDate)).toEqual(['2027-01-08', '2027-01-12', null])
    const later = keepExamsAhead(subjects, new Date(2027, 5, 1))
    const [a, b] = later.map((s) => new Date(`${s.examDate}T00:00:00`))
    expect(a!.getTime()).toBeGreaterThan(new Date(2027, 5, 15).getTime())
    expect(a!.getDay()).toBe(5)
    expect(Math.round((b!.getTime() - a!.getTime()) / 86_400_000)).toBe(4)
  })
  it('hết giờ học ba tiếng, vào học một hồi dồn dần', () => {
    expect(drumBeats('focus')).toHaveLength(3)
    const gaps = drumBeats('break').slice(0, 8).map((b) => b.at)
    const steps = gaps.slice(1).map((at, i) => at - (gaps[i] ?? 0))
    expect(steps.every((s, i) => i === 0 || s < (steps[i - 1] ?? 0))).toBe(true)
  })
})
