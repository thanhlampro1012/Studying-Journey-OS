import { describe, expect, it } from 'vitest'
import { correctAnswerText, gradeAttempt, gradeQuestion, isAnswered, normalizeShortAnswer, postMortem } from '@/features/exam/lib/examGrader'
import type { ExamQuestion, QuestionResult } from '@/types/exam'

const base = { chapterTag: 'C4', promptMd: 'Q', explanationMd: null, difficulty: 2 }
const single: ExamQuestion = { ...base, id: 's', questionType: 'single_choice', options: ['A', 'B', 'C'], correctAnswer: 1 }
const multi: ExamQuestion = { ...base, id: 'm', questionType: 'multi_choice', options: ['TCP', 'UDP', 'IP', 'ICMP'], correctAnswer: [0, 1] }
const short: ExamQuestion = { ...base, id: 'sh', questionType: 'short_answer', options: [], correctAnswer: ['O(n log n)', 'nlogn'] }
const essay: ExamQuestion = { ...base, id: 'e', questionType: 'essay', options: [], correctAnswer: 'Giải thích...' }

describe('gradeQuestion', () => {
  it('single_choice', () => {
    expect(gradeQuestion(single, 1)).toBe(true)
    expect(gradeQuestion(single, 0)).toBe(false)
    expect(gradeQuestion(single, null)).toBe(false)
  })
  it('multi_choice: đúng đủ, không thừa, không quan tâm thứ tự', () => {
    expect(gradeQuestion(multi, [1, 0])).toBe(true)
    expect(gradeQuestion(multi, [0])).toBe(false)
    expect(gradeQuestion(multi, [0, 1, 2])).toBe(false)
    expect(gradeQuestion(multi, 0)).toBe(false)
  })
  it('short_answer: không dấu, không phân biệt hoa thường/khoảng trắng, nhiều đáp án chấp nhận', () => {
    expect(gradeQuestion(short, 'o(N LOG N)')).toBe(true)
    expect(gradeQuestion(short, '  n log n ')).toBe(true)
    expect(gradeQuestion(short, 'O(n^2)')).toBe(false)
    expect(normalizeShortAnswer('Định tuyến  tĩnh')).toBe('dinhtuyentinh')
  })
  it('essay: theo tự chấm, nhưng bỏ trống luôn sai', () => {
    expect(gradeQuestion(essay, 'bài làm', true)).toBe(true)
    expect(gradeQuestion(essay, 'bài làm', false)).toBe(false)
    expect(gradeQuestion(essay, '   ', true)).toBe(false)
  })
  it('isAnswered', () => {
    expect([null, undefined, '', '  ', []].map((v) => isAnswered(v as never))).toEqual([false, false, false, false, false])
    expect(isAnswered(0)).toBe(true)
  })
})

describe('gradeAttempt', () => {
  it('tính điểm % làm tròn 2 chữ số, giữ cờ + thời gian', () => {
    const out = gradeAttempt({
      questions: [single, multi, short],
      answers: { s: 1, m: [0], sh: 'nlogn' },
      flags: { m: true },
      seconds: { s: 12.4, m: 90.6 },
      selfMarks: {},
    })
    expect(out.correctCount).toBe(2)
    expect(out.scorePct).toBe(66.67)
    expect(out.results[1]).toEqual({ questionId: 'm', answer: [0], correct: false, flagged: true, seconds: 91 })
    expect(out.results[2]?.seconds).toBe(0)
  })
})

describe('postMortem', () => {
  const r = (questionId: string, correct: boolean, seconds: number, extra: Partial<QuestionResult> = {}): QuestionResult => ({
    questionId,
    answer: 1,
    correct,
    flagged: false,
    seconds,
    ...extra,
  })
  const qs: ExamQuestion[] = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ ...single, id, chapterTag: i < 2 ? 'Subnet' : 'TCP' }))

  it('phát hiện câu sa lầy, câu làm ẩu, câu bỏ trống, cờ phân vân đúng', () => {
    const pm = postMortem(qs, [
      r('a', false, 240, { flagged: true }),
      r('b', true, 60),
      r('c', true, 50),
      r('d', false, 5),
      r('e', false, 40, { answer: null }),
    ])
    expect(pm.medianSeconds).toBe(50)
    expect(pm.slowWrong.map((x) => x.questionId)).toEqual(['a'])
    expect(pm.rushedWrong.map((x) => x.questionId)).toEqual(['d'])
    expect(pm.unanswered).toBe(1)
    expect(pm.flaggedWrong).toBe(1)
    expect(pm.byChapter).toEqual([
      { chapterTag: 'TCP', correct: 1, total: 3 },
      { chapterTag: 'Subnet', correct: 1, total: 2 },
    ])
  })
  it('đề trống không lỗi', () => expect(postMortem([], []).medianSeconds).toBe(0))
})

describe('correctAnswerText', () => {
  it('hiển thị đáp án dạng chữ', () => {
    expect(correctAnswerText(single)).toBe('B')
    expect(correctAnswerText(multi)).toBe('TCP · UDP')
    expect(correctAnswerText(short)).toBe('O(n log n) / nlogn')
  })
})
