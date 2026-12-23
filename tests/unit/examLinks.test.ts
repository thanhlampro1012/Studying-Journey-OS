import { describe, expect, it } from 'vitest'
import { MINI_EXAM_MAX_QUESTIONS, attemptToMistakes, mistakesToMiniExam } from '@/features/exam/lib/examLinks'
import { NewMistakeSchema, type Mistake } from '@/types/domain'
import { ExamBankSchema, type ExamQuestion, type QuestionResult } from '@/types/exam'

const base = { chapterTag: 'TCP', explanationMd: 'Vì SYN trước', difficulty: 2 }
const qs: ExamQuestion[] = [
  { ...base, id: 'a', questionType: 'single_choice', promptMd: '## Thứ tự **cờ** TCP?', options: ['SYN-ACK', 'SYN'], correctAnswer: 1 },
  { ...base, id: 'b', questionType: 'short_answer', promptMd: 'Host /28?', options: [], correctAnswer: '14' },
  { ...base, id: 'c', questionType: 'single_choice', promptMd: 'Cổng HTTPS?', options: ['80', '443'], correctAnswer: 1 },
  { ...base, id: 'd', questionType: 'single_choice', promptMd: 'Câu đúng', options: ['x', 'y'], correctAnswer: 0 },
]
const r = (questionId: string, answer: QuestionResult['answer'], correct: boolean, seconds: number): QuestionResult => ({ questionId, answer, correct, flagged: false, seconds })

describe('attemptToMistakes', () => {
  const mistakes = attemptToMistakes({
    attemptId: 'att_1',
    subjectId: 'sub_net',
    questions: qs,
    results: [r('a', 0, false, 300), r('b', null, false, 20), r('c', 0, false, 3), r('d', 0, true, 60)],
  })

  it('chỉ câu sai, gắn lượt thi + môn, hợp lệ theo schema', () => {
    expect(mistakes).toHaveLength(3)
    for (const m of mistakes) expect(NewMistakeSchema.parse(m)).toMatchObject({ sourceAttemptId: 'att_1', subjectId: 'sub_net', chapterTag: 'TCP' })
  })
  it('đoán nguyên nhân từ thời gian: sa lầy / bỏ trống -> áp lực thời gian, quá nhanh -> đọc nhầm', () => {
    expect(mistakes.map((m) => m.rootCause)).toEqual(['time_pressure', 'time_pressure', 'misread'])
  })
  it('tiêu đề gọn (bỏ ký hiệu Markdown), ghi lại đáp án đã chọn và đáp án đúng', () => {
    const [a, b] = mistakes
    expect(a?.title).toBe('Thứ tự cờ TCP?')
    expect(a?.problemMd).toContain('A. SYN-ACK\nB. SYN')
    expect(a?.wrongApproachMd).toBe('Chọn: SYN-ACK')
    expect(a?.correctSolutionMd).toBe('**Đáp án:** SYN\n\nVì SYN trước')
    expect(b?.wrongApproachMd).toBeNull()
  })
})

describe('mistakesToMiniExam', () => {
  const m = (id: string, over: Partial<Mistake> = {}): Mistake => ({
    id,
    subjectId: 'sub_net',
    sourceAttemptId: null,
    chapterTag: 'VLSM',
    title: `Lỗi ${id}`,
    problemMd: 'Đề',
    wrongApproachMd: null,
    correctSolutionMd: 'Lời giải',
    rootCause: 'concept_gap',
    mastered: false,
    createdAt: `2027-01-${id.padStart(2, '0')}T00:00:00.000Z`,
    ...over,
  })

  it('đề tự luận hợp lệ từ lỗi chưa khắc phục, mới nhất trước, lọc theo môn', () => {
    const bank = mistakesToMiniExam([m('1'), m('3'), m('2', { mastered: true }), m('4', { subjectId: 'sub_dsa' })], 'sub_net')
    if (!bank) throw new Error('null')
    expect(ExamBankSchema.parse({ ...bank, id: 'x', createdAt: '2027-01-01T00:00:00.000Z' }).questions.map((q) => q.id)).toEqual(['mq_3', 'mq_1'])
    expect(bank).toMatchObject({ sourceType: 'mistake_generated', timeLimitMinutes: 15, title: 'Diệt lỗi sai — 2 câu' })
  })
  it('tối đa 10 câu; không còn lỗi -> null', () => {
    const many = Array.from({ length: 14 }, (_, i) => m(String(i + 1)))
    expect(mistakesToMiniExam(many, null)?.questions).toHaveLength(MINI_EXAM_MAX_QUESTIONS)
    expect(mistakesToMiniExam([m('1', { mastered: true })], null)).toBeNull()
  })
})
