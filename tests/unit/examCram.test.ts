import { describe, expect, it } from 'vitest'
import { buildCramPracticeBank, buildExamCramPlans } from '@/features/subjects/lib/examCram'
import type { ReviewCard } from '@/types/cards'
import type { Mistake, Subject } from '@/types/domain'
import type { ExamAttempt, ExamBank } from '@/types/exam'

const NOW = new Date(2026, 11, 10, 9, 0) // 10/12/2026

const subject = (overrides: Partial<Subject>): Subject => ({
  id: 'sub_1',
  code: 'CS204',
  name: 'Mạng máy tính',
  colorHex: '#0969DA',
  examDate: '2026-12-14', // còn 4 ngày
  targetChapters: 10,
  completedChapters: 6,
  xp: 0,
  isArchived: false,
  ...overrides,
})

const card = (overrides: Partial<ReviewCard>): ReviewCard => ({
  id: 'c1',
  subjectId: 'sub_1',
  sourceType: 'flashcard',
  sourceRefId: null,
  sourcePage: null,
  frontMd: 'TCP handshake?',
  backMd: 'SYN -> SYN-ACK -> ACK',
  easeFactor: 1.9,
  intervalDays: 1,
  repetitions: 1,
  nextReviewAt: new Date(2026, 11, 9, 8, 0).toISOString(),
  lastReviewedAt: new Date(2026, 11, 8, 8, 0).toISOString(),
  createdAt: new Date(2026, 11, 1, 8, 0).toISOString(),
  ...overrides,
})

const mistake = (overrides: Partial<Mistake>): Mistake => ({
  id: 'm1',
  subjectId: 'sub_1',
  sourceAttemptId: null,
  chapterTag: 'Subnetting',
  title: 'Tính nhầm broadcast address',
  problemMd: 'Tìm địa chỉ broadcast của 192.168.1.0/26',
  wrongApproachMd: 'Lấy .64',
  correctSolutionMd: '192.168.1.63',
  rootCause: 'formula_error',
  mastered: false,
  createdAt: '2026-12-09T10:00:00Z',
  sourceDocId: 'doc_net',
  sourcePage: 18,
  ...overrides,
})

const bank: ExamBank = {
  id: 'bank_1',
  subjectId: 'sub_1',
  title: 'Giữa kỳ Mạng',
  description: null,
  timeLimitMinutes: 30,
  sourceType: 'manual',
  createdAt: '2026-12-01T00:00:00Z',
  questions: [
    {
      id: 'q1',
      chapterTag: 'Subnetting',
      questionType: 'short_answer',
      promptMd: 'Số host hữu dụng của /26?',
      options: [],
      correctAnswer: '62',
      explanationMd: '2^6 - 2 = 62',
      difficulty: 3,
      sourceDocId: 'doc_net',
      sourcePage: 17,
    },
    {
      id: 'q2',
      chapterTag: 'DNS',
      questionType: 'short_answer',
      promptMd: 'Cổng mặc định DNS?',
      options: [],
      correctAnswer: '53',
      explanationMd: null,
      difficulty: 1,
    },
  ],
}

const attempt: ExamAttempt = {
  id: 'att_1',
  bankId: 'bank_1',
  subjectId: 'sub_1',
  mode: 'normal',
  scorePct: 50,
  correctCount: 1,
  totalQuestions: 2,
  durationSeconds: 120,
  tabSwitchWarnings: 0,
  completedAt: '2026-12-08T10:00:00Z',
  snapshot: {
    bankTitle: bank.title,
    questions: bank.questions,
    results: [
      { questionId: 'q1', answer: '64', correct: false, flagged: false, seconds: 45 },
      { questionId: 'q2', answer: '53', correct: true, flagged: false, seconds: 15 },
    ],
  },
}

describe('Exam Cram Mode (Nước rút ≤ 7 ngày trước thi)', () => {
  it('chỉ chọn môn thi trong 0..7 ngày và tổng hợp DailyPacer + thẻ yếu + lỗi sai + chương yếu nhất', () => {
    const subjects = [
      subject({ id: 'sub_1', name: 'Mạng máy tính', examDate: '2026-12-14' }), // 4 ngày
      subject({ id: 'sub_2', name: 'Giải tích', examDate: '2026-12-12', completedChapters: 8 }), // 2 ngày (gấp hơn)
      subject({ id: 'sub_far', name: 'Môn xa', examDate: '2026-12-25' }), // 15 ngày -> bỏ
      subject({ id: 'sub_past', name: 'Đã thi', examDate: '2026-12-05' }), // đã qua -> bỏ
      subject({ id: 'sub_arch', name: 'Lưu trữ', examDate: '2026-12-11', isArchived: true }), // lưu trữ -> bỏ
    ]

    const plans = buildExamCramPlans({
      subjects,
      cards: [
        card({ id: 'c_weak', subjectId: 'sub_1', easeFactor: 1.8 }),
        card({ id: 'c_strong', subjectId: 'sub_1', easeFactor: 2.7, repetitions: 5, nextReviewAt: new Date(2026, 11, 20).toISOString() }),
      ],
      mistakes: [
        mistake({ id: 'm_open', mastered: false }),
        mistake({ id: 'm_done', mastered: true }),
      ],
      attempts: [attempt],
      banks: [bank],
      now: NOW,
    })

    expect(plans.map((p) => p.subject.id)).toEqual(['sub_2', 'sub_1'])
    const netPlan = plans[1]
    if (!netPlan) throw new Error('Thiếu plan')
    expect(netPlan.daysLeft).toBe(4)
    expect(netPlan.pace.chaptersLeft).toBe(4)
    expect(netPlan.pace.todayTarget).toBe(2) // 4 chương / (4 - 2 ngày ôn) = 2 chương/ngày
    expect(netPlan.weakCards.map((c) => c.id)).toEqual(['c_weak'])
    expect(netPlan.openMistakes.map((m) => m.id)).toEqual(['m_open'])
    expect(netPlan.weakChapters[0]?.chapterTag).toBe('Subnetting')
    expect(netPlan.weakChapters[0]?.accuracy).toBe(0)
  })

  it('buildCramPracticeBank ưu tiên chương yếu nhất, gộp lỗi sai chưa khắc phục và giữ neo trang bài giảng', () => {
    const [plan] = buildExamCramPlans({
      subjects: [subject({})],
      cards: [],
      mistakes: [mistake({})],
      attempts: [attempt],
      banks: [bank],
      now: NOW,
    })
    if (!plan) throw new Error('Thiếu plan')
    const cramBank = buildCramPracticeBank(plan, [bank])
    expect(cramBank).not.toBeNull()
    expect(cramBank?.title).toContain('Subnetting')
    // Câu hỏi từ ngân hàng chương Subnetting (accuracy 0%) đứng đầu, kèm lỗi sai từ MistakeVault có giữ sourcePage
    expect(cramBank?.questions[0]?.chapterTag).toBe('Subnetting')
    expect(cramBank?.questions[0]?.sourcePage).toBe(17)
    const mistakeQuestion = cramBank?.questions.find((q) => q.questionType === 'essay')
    expect(mistakeQuestion?.sourceDocId).toBe('doc_net')
    expect(mistakeQuestion?.sourcePage).toBe(18)
  })
})
