/**
 * Logic thuần cho trình soạn/sửa bộ đề (`ExamComposer`):
 * - Giữ nguyên UUID câu hỏi cũ khi chỉnh sửa bộ đề (tránh đứt tham chiếu lịch sử / thống kê).
 * - Hỗ trợ đầy đủ `chapterTag`, `difficulty` (1–5), `explanationMd` và neo bài giảng `sourceDocId` / `sourcePage`.
 */
import { z } from 'zod'
import { NewExamBankSchema, QuestionTypeSchema, type ExamBank, type NewExamBank } from '@/types/exam'
import type { Subject } from '@/types/domain'

export const DraftQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string(),
  answer: z.string(),
  kind: QuestionTypeSchema,
  options: z.string(),
  chapterTag: z.string().default('Ôn tập'),
  difficulty: z.number().int().min(1).max(5).default(3),
  explanationMd: z.string().default(''),
  sourceDocId: z.string().default(''),
  sourcePage: z.string().default(''),
})
export type DraftQuestion = z.infer<typeof DraftQuestionSchema>

export const DraftComposerSchema = z.object({
  title: z.string(),
  subjectId: z.string(),
  minutes: z.string(),
  questions: z.array(DraftQuestionSchema).min(1),
})
export type DraftComposer = z.infer<typeof DraftComposerSchema>

export const createEmptyDraftQuestion = (id: string = crypto.randomUUID()): DraftQuestion => ({
  id,
  prompt: '',
  answer: '',
  kind: 'short_answer',
  options: '',
  chapterTag: 'Ôn tập',
  difficulty: 3,
  explanationMd: '',
  sourceDocId: '',
  sourcePage: '',
})

export function bankToComposerDraft(bank: ExamBank | undefined, selectedSubject?: Pick<Subject, 'id' | 'name'>): DraftComposer {
  return {
    subjectId: bank?.subjectId ?? selectedSubject?.id ?? '',
    title: bank?.title ?? (selectedSubject ? `Ôn tập ${selectedSubject.name}` : ''),
    minutes: String(bank?.timeLimitMinutes ?? 15),
    questions: bank?.questions.map((q) => ({
      id: q.id,
      prompt: q.promptMd,
      kind: q.questionType,
      options: q.options.join('\n'),
      answer:
        q.questionType === 'single_choice'
          ? String(q.correctAnswer + 1)
          : q.questionType === 'multi_choice'
            ? q.correctAnswer.map((v) => v + 1).join(', ')
            : Array.isArray(q.correctAnswer)
              ? q.correctAnswer.join('\n')
              : q.correctAnswer,
      chapterTag: q.chapterTag,
      difficulty: q.difficulty,
      explanationMd: q.explanationMd ?? '',
      sourceDocId: q.sourceDocId ?? '',
      sourcePage: q.sourcePage ? String(q.sourcePage) : '',
    })) ?? [createEmptyDraftQuestion()],
  }
}

/**
 * Chuyển bản nháp thành `NewExamBank` hợp lệ:
 * - Câu hỏi cũ luôn GIỮ nguyên `q.id` (trùng ID trong `existingBank` hoặc ID hợp lệ chưa trùng).
 * - Câu hỏi trùng ID với câu trước đó trong cùng form được cấp UUID mới để đảm bảo tính duy nhất.
 */
export function buildExamBankFromDraft(
  draft: DraftComposer,
  existingBank?: ExamBank,
  generateId: () => string = () => crypto.randomUUID(),
): { ok: true; data: NewExamBank } | { ok: false; error: string } {
  const usedIds = new Set<string>()
  const result = NewExamBankSchema.safeParse({
    title: draft.title.trim(),
    subjectId: draft.subjectId || null,
    timeLimitMinutes: Number(draft.minutes),
    description: existingBank?.description ?? null,
    sourceType: existingBank?.sourceType ?? 'manual',
    questions: draft.questions.map((q) => {
      const stableId = q.id.trim() && !usedIds.has(q.id.trim()) ? q.id.trim() : generateId()
      usedIds.add(stableId)
      const choice = q.kind === 'single_choice' || q.kind === 'multi_choice'
      const lines = q.answer
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      const indexes = q.answer
        .split(',')
        .map((s) => Number(s.trim()) - 1)
      const parsedPage = q.sourcePage.trim() ? Number(q.sourcePage.trim()) : null
      const sourcePage = parsedPage !== null && Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : null
      const sourceDocId = q.sourceDocId.trim() || null

      return {
        id: stableId,
        chapterTag: q.chapterTag.trim() || 'Ôn tập',
        difficulty: Math.min(5, Math.max(1, Math.round(q.difficulty || 3))),
        questionType: q.kind,
        options: choice ? q.options.split('\n').map((s) => s.trim()).filter(Boolean) : [],
        explanationMd: q.explanationMd.trim() || null,
        promptMd: q.prompt.trim(),
        correctAnswer:
          q.kind === 'short_answer'
            ? lines
            : q.kind === 'essay'
              ? q.answer.trim()
              : q.kind === 'single_choice'
                ? Number(q.answer.trim()) - 1
                : [...new Set(indexes)],
        ...(sourceDocId !== null ? { sourceDocId } : {}),
        ...(sourcePage !== null ? { sourcePage } : {}),
      }
    }),
  })

  if (!result.success) {
    return { ok: false, error: 'Kiểm tra tên đề, thời gian, nội dung câu hỏi, đáp án và số trang bài giảng.' }
  }
  return { ok: true, data: result.data }
}
