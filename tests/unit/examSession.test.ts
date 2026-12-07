import { describe, expect, it } from 'vitest'
import {
  durationSeconds,
  finish,
  goTo,
  isTimeUp,
  recordTabSwitch,
  remainingMs,
  setAnswer,
  startExam,
  toggleFlag,
  toggleOption,
  unansweredCount,
} from '@/features/exam/lib/examSession'
import { restoreExamDraft } from '@/features/exam/lib/examDraft'
import type { ExamQuestion } from '@/types/exam'

const q = (id: string): ExamQuestion => ({ id, chapterTag: 'C', promptMd: id, explanationMd: null, difficulty: 2, questionType: 'single_choice', options: ['a', 'b'], correctAnswer: 0 })
const T0 = 1_000_000

describe('examSession', () => {
  it('cộng dồn thời gian từng câu theo mốc khi chuyển câu (kể cả quay lại)', () => {
    let s = startExam([q('a'), q('b')], 10, T0)
    s = goTo(s, 1, T0 + 30_000) // a: 30s
    s = goTo(s, 0, T0 + 50_000) // b: 20s
    s = finish(s, T0 + 60_000) // a: +10s
    expect(s.seconds).toEqual({ a: 40, b: 20 })
    expect(durationSeconds(s)).toBe(60)
  })

  it('hết giờ: thời gian bị chặn ở endsAt, finishedAt = endsAt dù nộp trễ', () => {
    let s = startExam([q('a')], 1, T0)
    expect(remainingMs(s, T0 + 15_000)).toBe(45_000)
    expect(isTimeUp(s, T0 + 60_000)).toBe(true)
    s = finish(s, T0 + 5 * 60_000) // tab ngủ, quay lại sau 5 phút
    expect(s.seconds.a).toBe(60)
    expect(s.finishedAt).toBe(T0 + 60_000)
  })

  it('trả lời, nhiều đáp án, cờ, đếm câu bỏ trống', () => {
    let s = startExam([q('a'), q('b'), q('c')], 10, T0)
    s = setAnswer(s, 'a', 1)
    s = toggleOption(s, 'b', 2)
    s = toggleOption(s, 'b', 0)
    expect(s.answers.b).toEqual([0, 2])
    s = toggleOption(s, 'b', 0)
    s = toggleOption(s, 'b', 2)
    expect(s.answers.b).toBeNull() // bỏ hết -> coi như chưa làm
    s = toggleFlag(s, 'c')
    expect(s.flags.c).toBe(true)
    expect(unansweredCount(s)).toBe(2)
  })

  it('chuyển tab bị ghi nhận; sau khi nộp thì khóa mọi thao tác', () => {
    let s = recordTabSwitch(startExam([q('a'), q('b')], 10, T0))
    s = finish(s, T0 + 1000)
    const frozen = s
    expect(s.tabSwitches).toBe(1)
    expect(setAnswer(s, 'a', 1)).toBe(frozen)
    expect(goTo(s, 1, T0 + 2000)).toBe(frozen)
    expect(toggleFlag(s, 'a')).toBe(frozen)
    expect(recordTabSwitch(s)).toBe(frozen)
    expect(finish(s, T0 + 9000)).toBe(frozen)
  })

  it('goTo chặn chỉ số ngoài phạm vi', () => {
    const s = startExam([q('a'), q('b')], 10, T0)
    expect(goTo(s, 9, T0).index).toBe(1)
    expect(goTo(s, -3, T0).index).toBe(0)
  })
})

describe('bài thi đang làm', () => {
  const questions = [q('a'), q('b')]
  const session = goTo(setAnswer(startExam(questions, 1, T0), 'a', 0), 1, T0 + 10_000)

  it('giữ đáp án, câu hiện tại và hạn nộp khi khôi phục', () => {
    expect(restoreExamDraft(JSON.stringify(session), questions, T0 + 20_000)).toEqual(session)
  })

  it('mở lại quá hạn thì chốt thời gian đúng hạn nộp', () => {
    const draft = restoreExamDraft(JSON.stringify(session), questions, T0 + 120_000)
    expect(draft?.finishedAt).toBe(T0 + 60_000)
    expect(draft?.seconds).toEqual({ a: 10, b: 50 })
  })

  it('bỏ qua bản nháp hỏng hoặc khác câu hỏi', () => {
    expect(restoreExamDraft('{', questions, T0)).toBeNull()
    expect(restoreExamDraft(JSON.stringify(session), [q('c')], T0)).toBeNull()
  })
})
