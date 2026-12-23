import { describe, expect, it } from 'vitest'
import { reportStory } from '@/features/report/lib/reportStory'
import { buildSemesterReport, currentSemester, lastDays, monthsInRange, rangeLabel, type ReportInput } from '@/features/report/lib/semesterReport'
import type { Readiness } from '@/lib/readiness'
import type { ReviewCard } from '@/types/cards'
import type { FocusSession, Mistake, Subject } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'

const d = (y: number, m: number, day: number, h = 9) => new Date(y, m - 1, day, h).toISOString()

const subject = (id: string, name: string, archived = false) =>
  ({ id, name, code: id, colorHex: '#123456', examDate: null, targetChapters: 8, completedChapters: 3, xp: 0, isArchived: archived }) as Subject
const session = (iso: string, minutes: number, subjectId: string | null) => ({ id: iso + subjectId, startedAt: iso, actualMinutes: minutes, subjectId }) as FocusSession
const attempt = (iso: string, score: number, subjectId: string) =>
  ({ id: iso, subjectId, completedAt: iso, scorePct: score, snapshot: { questions: [], results: [] } }) as unknown as ExamAttempt
const mistake = (iso: string, subjectId: string, mastered: boolean, rootCause: Mistake['rootCause'] = 'concept_gap') =>
  ({ id: iso + mastered, subjectId, createdAt: iso, mastered, rootCause }) as Mistake

describe('Báo cáo học kỳ — khoảng thời gian', () => {
  it('học kỳ theo lịch đại học VN: HK1 01/08 -> 31/01, HK2 01/02 -> 31/07', () => {
    const hk1 = currentSemester(new Date(2026, 11, 4))
    expect(hk1.label).toBe('Học kỳ 1, 2026–2027')
    expect(rangeLabel(hk1)).toBe('01/08/2026 đến 31/01/2027')
    // Tháng 1 vẫn thuộc HK1 của năm học trước
    expect(currentSemester(new Date(2027, 0, 15)).label).toBe('Học kỳ 1, 2026–2027')
    const hk2 = currentSemester(new Date(2027, 2, 1))
    expect(hk2.label).toBe('Học kỳ 2, 2026–2027')
    expect(rangeLabel(hk2)).toBe('01/02/2027 đến 31/07/2027')
  })

  it('N ngày gần nhất tính cả hôm nay', () => {
    expect(rangeLabel(lastDays(new Date(2026, 11, 4, 15), 7))).toBe('28/11/2026 đến 04/12/2026')
  })

  it('liệt kê các tháng giao với khoảng', () => {
    const months = monthsInRange({ from: new Date(2026, 7, 1), to: new Date(2027, 1, 1) })
    expect(months.map((m) => m.label)).toEqual(['T8', 'T9', 'T10', 'T11', 'T12', 'T1'])
    expect(months[5]?.key).toBe('2027-01')
  })
})

describe('Báo cáo học kỳ — số liệu', () => {
  const input: ReportInput = {
    subjects: [subject('net', 'Mạng'), subject('dsa', 'CTDL'), subject('old', 'Môn cũ', true)],
    sessions: [
      session(d(2026, 9, 1), 60, 'net'),
      session(d(2026, 9, 2), 30, 'dsa'),
      session(d(2026, 9, 3), 45, 'net'),
      session(d(2026, 10, 10), 25, null),
      session(d(2026, 7, 20), 999, 'net'), // trước học kỳ -> bỏ
    ],
    attempts: [attempt(d(2026, 10, 1), 80, 'net'), attempt(d(2026, 11, 1), 60, 'net')],
    mistakes: [mistake(d(2026, 9, 5), 'net', false), mistake(d(2026, 9, 6), 'net', true, 'misread'), mistake(d(2026, 6, 1), 'dsa', false)],
    problems: [],
    cards: [{ intervalDays: 30 }, { intervalDays: 3 }] as ReviewCard[],
    readiness: new Map([['net', { score: 64 } as Readiness]]),
  }
  const report = buildSemesterReport(input, currentSemester(new Date(2026, 11, 4)))

  it('tổng chỉ tính trong khoảng; chuỗi dài nhất chỉ trong khoảng', () => {
    expect(report.totals.minutes).toBe(160)
    expect(report.totals.sessions).toBe(4)
    expect(report.totals.activeDays).toBe(4)
    expect(report.totals.longestStreak).toBe(3) // 1–3/9
    expect(report.totals.avgScore).toBe(70)
    expect(report.totals.mistakesLogged).toBe(2)
    expect(report.totals.mistakesMastered).toBe(1)
    expect(report.totals.matureCards).toBe(1)
  })

  it('theo tháng: đủ 6 tháng của học kỳ, tháng trống = 0', () => {
    expect(report.months.map((m) => m.minutes)).toEqual([0, 135, 25, 0, 0, 0])
  })

  it('theo môn: bỏ môn đã lưu trữ, sắp theo thời gian học; lỗi chưa sửa tính mọi lúc', () => {
    expect(report.subjects.map((r) => r.subject.id)).toEqual(['net', 'dsa'])
    expect(report.subjects[0]).toMatchObject({ minutes: 105, exams: 2, avgScore: 70, openMistakes: 1, readiness: 64 })
    expect(report.subjects[1]).toMatchObject({ minutes: 30, exams: 0, avgScore: null, openMistakes: 1, readiness: null })
  })

  it('nguyên nhân lỗi sai trong khoảng, nhiều nhất trước', () => {
    expect(report.rootCauses).toEqual([
      { cause: 'concept_gap', count: 1 },
      { cause: 'misread', count: 1 },
    ])
  })
})

describe('reportStory', () => {
  const none = { minutes: 0, sessions: 0, activeDays: 0, longestStreak: 0, exams: 0, avgScore: null, mistakesLogged: 0, mistakesMastered: 0, solved: 0, cards: 0, matureCards: 0 }
  it('chỉ kể những gì có làm', () => {
    expect(reportStory(none)).toEqual(['Chưa có buổi tự học nào.'])
    expect(reportStory({ ...none, minutes: 90, sessions: 3, activeDays: 2, longestStreak: 2, exams: 1, avgScore: 67, mistakesLogged: 4, mistakesMastered: 1 })).toEqual([
      'Tự học 2 ngày, tổng 1 giờ rưỡi qua 3 buổi. Dài nhất học liền 2 ngày.',
      'Làm 1 đề thi thử, trung bình 6,7 điểm.',
      'Ghi lại 4 lỗi sai, sửa xong 1.',
    ])
  })
})
