import { describe, expect, it } from 'vitest'
import { scoreOutOfTen, spokenSeconds, teacherNote } from '@/features/exam/lib/teacherNote'
import { ExamQuestionSchema, type QuestionResult } from '@/types/exam'

const question = (id: string, chapterTag: string) =>
  ExamQuestionSchema.parse({ id, chapterTag, difficulty: 3, questionType: 'single_choice', options: ['a', 'b'], correctAnswer: 0, promptMd: id, explanationMd: null })
const result = (questionId: string, over: Partial<QuestionResult> = {}): QuestionResult => ({ questionId, answer: 0, correct: true, flagged: false, seconds: 40, ...over })

const paper = (results: QuestionResult[], over: object = {}) => ({
  scorePct: (results.filter((r) => r.correct).length / results.length) * 100,
  mode: 'normal' as const,
  tabSwitchWarnings: 0,
  snapshot: { bankTitle: 'Đề', questions: results.map((r, i) => question(r.questionId, i < 2 ? 'Chương 1' : 'Chương 2')), results },
  ...over,
})

describe('điểm và lời phê', () => {
  it('đổi phần trăm sang thang 10 kiểu Việt Nam', () => {
    expect(scoreOutOfTen(100)).toBe('10')
    expect(scoreOutOfTen(73.33)).toBe('7,3')
    expect(scoreOutOfTen(0)).toBe('0')
  })
  it('đọc số giây như người nói', () => {
    expect(spokenSeconds(65)).toBe('1 phút 5 giây')
    expect(spokenSeconds(120)).toBe('2 phút')
    expect(spokenSeconds(0)).toBe('0 giây')
  })
  it('đúng hết thì chỉ khen, không bịa thêm chỗ yếu', () => {
    expect(teacherNote(paper([result('1'), result('2'), result('3'), result('4')]))).toBe('Làm tốt lắm.')
  })
  it('nêu câu bỏ trống và chương yếu nhất', () => {
    const note = teacherNote(paper([result('1'), result('2'), result('3', { correct: false, answer: null }), result('4', { correct: false, answer: 1 })]))
    expect(note).toBe('Qua, nhưng chưa vững. Bỏ trống 1 câu, lần sau cứ viết thử. Yếu nhất phần Chương 2.')
  })
  it('nói câu nào làm vội', () => {
    const note = teacherNote(paper([result('1', { correct: false, answer: 1, seconds: 3 }), result('2'), result('3'), result('4')]))
    expect(note).toContain('Câu 1 làm vội nên sai.')
  })
  it('nhắc tiến bộ khi hơn lần trước rõ rệt', () => {
    expect(teacherNote(paper([result('1'), result('2'), result('3'), result('4')]), 75)).toBe('Làm tốt lắm. Tiến bộ 2,5 điểm so với lần trước.')
    expect(teacherNote(paper([result('1')]), 98)).toBe('Làm tốt lắm.')
  })
  it('chỉ nhắc rời phòng khi thi như thật', () => {
    const results = [result('1'), result('2')]
    expect(teacherNote(paper(results, { tabSwitchWarnings: 2 }))).not.toContain('Rời')
    expect(teacherNote(paper(results, { tabSwitchWarnings: 2, mode: 'boss_fight' }))).toContain('Rời phòng thi 2 lần.')
  })
})
