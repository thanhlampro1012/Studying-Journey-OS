import { describe, expect, it } from 'vitest'
import { bankToComposerDraft, buildExamBankFromDraft, createEmptyDraftQuestion } from '@/features/exam/lib/examComposer'
import type { ExamBank } from '@/types/exam'

const EXISTING_Q1 = '11111111-1111-4111-8111-111111111111'
const EXISTING_Q2 = '22222222-2222-4222-8222-222222222222'

const existingBank: ExamBank = {
  id: 'bank_1',
  subjectId: 'sub_dsa',
  title: 'Đề giữa kỳ DSA',
  description: 'Mô tả gốc',
  timeLimitMinutes: 30,
  sourceType: 'manual',
  createdAt: '2026-12-01T00:00:00Z',
  questions: [
    {
      id: EXISTING_Q1,
      chapterTag: 'Đồ thị',
      questionType: 'single_choice',
      promptMd: 'Độ phức tạp BFS?',
      options: ['O(V + E)', 'O(V^2)'],
      correctAnswer: 0,
      explanationMd: 'Mỗi đỉnh và cạnh thăm tối đa 1 lần.',
      difficulty: 2,
      sourceDocId: 'doc_dsa',
      sourcePage: 24,
    },
    {
      id: EXISTING_Q2,
      chapterTag: 'Cây nhị phân',
      questionType: 'short_answer',
      promptMd: 'Chiều cao tối đa cây AVL 7 nút?',
      options: [],
      correctAnswer: ['3'],
      explanationMd: null,
      difficulty: 4,
    },
  ],
}

describe('ExamComposer — giữ nguyên UUID câu hỏi & lưu chapterTag / difficulty / explanationMd / page anchor', () => {
  it('khi sửa đề, giữ nguyên UUID các câu hỏi cũ và cấp UUID mới cho câu mới thêm', () => {
    const draft = bankToComposerDraft(existingBank)
    expect(draft.questions[0]?.id).toBe(EXISTING_Q1)
    expect(draft.questions[0]?.chapterTag).toBe('Đồ thị')
    expect(draft.questions[0]?.difficulty).toBe(2)
    expect(draft.questions[0]?.explanationMd).toBe('Mỗi đỉnh và cạnh thăm tối đa 1 lần.')
    expect(draft.questions[0]?.sourceDocId).toBe('doc_dsa')
    expect(draft.questions[0]?.sourcePage).toBe('24')

    const first = draft.questions[0]
    const second = draft.questions[1]
    if (!first || !second) throw new Error('Thiếu câu hỏi trong bản nháp')

    const edited = {
      ...draft,
      questions: [
        { ...first, chapterTag: 'Đồ thị nâng cao', difficulty: 4, explanationMd: 'Dùng hàng đợi FIFO.', sourcePage: '25' },
        second,
        {
          ...createEmptyDraftQuestion('33333333-3333-4333-8333-333333333333'),
          kind: 'multi_choice' as const,
          chapterTag: 'Sắp xếp',
          difficulty: 5,
          prompt: 'Thuật toán nào có O(N log N) trường hợp xấu nhất?',
          options: 'Merge Sort\nHeap Sort\nQuick Sort',
          answer: '1, 2',
          explanationMd: 'Quick Sort xấu nhất là $O(N^2)$.',
        },
      ],
    }

    const built = buildExamBankFromDraft(edited, existingBank)
    expect(built.ok).toBe(true)
    if (!built.ok) return

    expect(built.data.description).toBe('Mô tả gốc')
    expect(built.data.questions.map((q) => q.id)).toEqual([
      EXISTING_Q1,
      EXISTING_Q2,
      '33333333-3333-4333-8333-333333333333',
    ])
    expect(built.data.questions[0]).toMatchObject({
      chapterTag: 'Đồ thị nâng cao',
      difficulty: 4,
      explanationMd: 'Dùng hàng đợi FIFO.',
      sourceDocId: 'doc_dsa',
      sourcePage: 25,
    })
    expect(built.data.questions[2]).toMatchObject({
      chapterTag: 'Sắp xếp',
      difficulty: 5,
      correctAnswer: [0, 1],
      explanationMd: 'Quick Sort xấu nhất là $O(N^2)$.',
    })
  })

  it('tự sinh UUID mới nếu hai câu trong form vô tình trùng ID', () => {
    const draft = bankToComposerDraft(existingBank)
    const first = draft.questions[0]
    if (!first) throw new Error('Thiếu câu hỏi')
    const built = buildExamBankFromDraft(
      { ...draft, questions: [first, { ...first, prompt: 'Câu nhân bản?' }] },
      existingBank,
      () => '99999999-9999-4999-8999-999999999999',
    )
    expect(built.ok).toBe(true)
    if (!built.ok) throw new Error(built.error)
    expect(built.data.questions[0]?.id).toBe(EXISTING_Q1)
    expect(built.data.questions[1]?.id).toBe('99999999-9999-4999-8999-999999999999')
  })
})
