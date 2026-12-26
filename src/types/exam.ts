/**
 * Đề thi thử, câu hỏi, lượt thi — map tới `exam_banks`, `exam_questions`, `exam_attempts`.
 *
 * Đáp án theo loại câu:
 *  - single_choice: số thứ tự phương án đúng (0-based)
 *  - multi_choice : mảng số thứ tự (thứ tự không quan trọng)
 *  - short_answer : chuỗi hoặc mảng chuỗi chấp nhận được (so khớp không dấu, bỏ khoảng trắng thừa)
 *  - essay        : đáp án mẫu dạng Markdown — người học TỰ CHẤM sau khi nộp (rubric tự chấm)
 */
import { z } from 'zod'

export const QuestionTypeSchema = z.enum(['single_choice', 'multi_choice', 'short_answer', 'essay'])
export type QuestionType = z.infer<typeof QuestionTypeSchema>

export const CorrectAnswerSchema = z.union([
  z.number().int().nonnegative(),
  z.array(z.number().int().nonnegative()).min(1),
  z.string().min(1),
  z.array(z.string().min(1)).min(1),
])
export type CorrectAnswer = z.infer<typeof CorrectAnswerSchema>

const BaseQuestion = z.object({
  id: z.string().min(1),
  chapterTag: z.string().min(1),
  promptMd: z.string().min(1),
  explanationMd: z.string().nullable(),
  difficulty: z.number().int().min(1).max(5),
  /** Neo tài liệu PDF + trang bài giảng (Lecture Page Anchor). */
  sourceDocId: z.string().min(1).nullable().optional(),
  sourcePage: z.number().int().positive().nullable().optional(),
})

/** Mỗi loại câu có ràng buộc riêng giữa `options` và `correctAnswer` -> discriminated union. */
export const ExamQuestionSchema = z.discriminatedUnion('questionType', [
  BaseQuestion.extend({
    questionType: z.literal('single_choice'),
    options: z.array(z.string().min(1)).min(2),
    correctAnswer: z.number().int().nonnegative(),
  }),
  BaseQuestion.extend({
    questionType: z.literal('multi_choice'),
    options: z.array(z.string().min(1)).min(2),
    correctAnswer: z.array(z.number().int().nonnegative()).min(1),
  }),
  BaseQuestion.extend({
    questionType: z.literal('short_answer'),
    options: z.array(z.string()).max(0).default([]),
    correctAnswer: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
  }),
  BaseQuestion.extend({
    questionType: z.literal('essay'),
    options: z.array(z.string()).max(0).default([]),
    correctAnswer: z.string().min(1),
  }),
]).superRefine((q, ctx) => {
  // Đáp án phải trỏ tới phương án có thật
  const indexes = q.questionType === 'single_choice' ? [q.correctAnswer] : q.questionType === 'multi_choice' ? q.correctAnswer : []
  if (indexes.some((i) => i >= q.options.length)) ctx.addIssue({ code: 'custom', message: `Câu ${q.id}: đáp án trỏ tới phương án không tồn tại` })
})
export type ExamQuestion = z.infer<typeof ExamQuestionSchema>

export const BankSourceSchema = z.enum(['manual', 'imported_deck', 'mistake_generated'])

export const ExamBankSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().nullable(),
  title: z.string().min(1).max(140),
  description: z.string().nullable(),
  timeLimitMinutes: z.number().int().min(1).max(240),
  sourceType: BankSourceSchema,
  questions: z.array(ExamQuestionSchema).min(1),
  createdAt: z.iso.datetime({ offset: true }),
})
export type ExamBank = z.infer<typeof ExamBankSchema>

export const NewExamBankSchema = ExamBankSchema.omit({ id: true, createdAt: true })
export type NewExamBank = z.input<typeof NewExamBankSchema>

/** Câu trả lời của người thi: số / mảng số / chữ, hoặc null nếu bỏ trống. */
export const AnswerValueSchema = z.union([z.number().int(), z.array(z.number().int()), z.string()]).nullable()
export type AnswerValue = z.infer<typeof AnswerValueSchema>

export const QuestionResultSchema = z.object({
  questionId: z.string(),
  answer: AnswerValueSchema,
  correct: z.boolean(),
  flagged: z.boolean(),
  seconds: z.number().nonnegative(),
})
export type QuestionResult = z.infer<typeof QuestionResultSchema>

export const ExamAttemptSchema = z.object({
  id: z.string().min(1),
  bankId: z.string().nullable(),
  subjectId: z.string().nullable(),
  mode: z.enum(['normal', 'boss_fight']),
  scorePct: z.number().min(0).max(100),
  correctCount: z.number().int().nonnegative(),
  totalQuestions: z.number().int().positive(),
  durationSeconds: z.number().int().nonnegative(),
  tabSwitchWarnings: z.number().int().nonnegative(),
  /** Bản chụp BẤT BIẾN đề + đáp án lúc thi: sửa ngân hàng câu hỏi sau này không làm lệch lịch sử. */
  snapshot: z.object({ bankTitle: z.string(), questions: z.array(ExamQuestionSchema), results: z.array(QuestionResultSchema) }),
  completedAt: z.iso.datetime({ offset: true }),
})
export type ExamAttempt = z.infer<typeof ExamAttemptSchema>

export const NewExamAttemptSchema = ExamAttemptSchema.omit({ id: true })
export type NewExamAttempt = z.input<typeof NewExamAttemptSchema>
