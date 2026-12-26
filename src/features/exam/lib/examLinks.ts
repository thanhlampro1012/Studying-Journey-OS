/**
 * Nối Thi thử <-> Kho lỗi sai (hàm thuần):
 *  - Câu làm sai trong lượt thi -> lỗi sai mới, nguyên nhân gốc được ĐOÁN từ thời gian làm câu
 *    (người học sửa lại được trong Kho lỗi sai).
 *  - Lỗi chưa khắc phục -> đề mini tự chấm để "diệt" điểm yếu trước ngày thi.
 */
import type { Mistake, NewMistake, RootCause } from '@/types/domain'
import type { ExamQuestion, NewExamBank, QuestionResult } from '@/types/exam'
import { correctAnswerText, isAnswered, postMortem } from './examGrader'

export const MINI_EXAM_MAX_QUESTIONS = 10
export const MINI_EXAM_MINUTES = 15

const firstLine = (md: string, max = 90): string => {
  const line = md.replace(/[#>*_`$]/g, '').split('\n').find((l) => l.trim()) ?? md
  const t = line.trim()
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t
}

/** Đoán nguyên nhân: bỏ trống / sa lầy -> áp lực thời gian; làm quá nhanh -> đọc nhầm đề; còn lại -> hổng lý thuyết. */
export function guessRootCause(r: QuestionResult, slowIds: Set<string>, rushedIds: Set<string>): RootCause {
  if (!isAnswered(r.answer) || slowIds.has(r.questionId)) return 'time_pressure'
  if (rushedIds.has(r.questionId)) return 'misread'
  return 'concept_gap'
}

function answerText(q: ExamQuestion, r: QuestionResult): string | null {
  const a = r.answer
  if (!isAnswered(a)) return null
  if (q.questionType === 'single_choice' && typeof a === 'number') return `Chọn: ${q.options[a] ?? '?'}`
  if (q.questionType === 'multi_choice' && Array.isArray(a)) return `Chọn: ${a.map((i) => q.options[i] ?? '?').join(' · ')}`
  return typeof a === 'string' ? `Trả lời: ${a}` : null
}

export function attemptToMistakes(args: {
  attemptId: string
  subjectId: string | null
  questions: ExamQuestion[]
  results: QuestionResult[]
}): (NewMistake & { questionId: string })[] {
  const pm = postMortem(args.questions, args.results)
  const slow = new Set(pm.slowWrong.map((r) => r.questionId))
  const rushed = new Set(pm.rushedWrong.map((r) => r.questionId))
  return args.results.flatMap((r) => {
    const q = args.questions.find((x) => x.id === r.questionId)
    if (!q || r.correct) return []
    const solution = [`**Đáp án:** ${correctAnswerText(q)}`, q.explanationMd].filter(Boolean).join('\n\n')
    return [
      {
        questionId: q.id,
        subjectId: args.subjectId,
        sourceAttemptId: args.attemptId,
        chapterTag: q.chapterTag,
        title: firstLine(q.promptMd),
        problemMd: q.promptMd + (q.options.length ? `\n\n${q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join('\n')}` : ''),
        wrongApproachMd: answerText(q, r),
        correctSolutionMd: solution,
        rootCause: guessRootCause(r, slow, rushed),
        ...(q.sourceDocId !== undefined ? { sourceDocId: q.sourceDocId } : {}),
        ...(q.sourcePage !== undefined ? { sourcePage: q.sourcePage } : {}),
      },
    ]
  })
}

/** Đề mini từ lỗi chưa khắc phục (mới nhất trước), mỗi lỗi = 1 câu tự luận tự chấm. */
export function mistakesToMiniExam(mistakes: Mistake[], subjectId: string | null): NewExamBank | null {
  const open = mistakes
    .filter((m) => !m.mastered && (!subjectId || m.subjectId === subjectId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MINI_EXAM_MAX_QUESTIONS)
  if (open.length === 0) return null
  return {
    subjectId,
    title: `Diệt lỗi sai — ${open.length} câu`,
    description: 'Đề tự sinh từ Kho lỗi sai. Tự viết lời giải rồi tự chấm theo đáp án mẫu.',
    timeLimitMinutes: MINI_EXAM_MINUTES,
    sourceType: 'mistake_generated',
    questions: open.map((m) => ({
      id: `mq_${m.id}`,
      chapterTag: m.chapterTag,
      questionType: 'essay' as const,
      options: [],
      promptMd: `**${m.title}**\n\n${m.problemMd}`,
      correctAnswer: m.correctSolutionMd,
      explanationMd: m.wrongApproachMd ? `Lần trước sai vì: ${m.wrongApproachMd}` : null,
      difficulty: 3,
      ...(m.sourceDocId !== undefined ? { sourceDocId: m.sourceDocId } : {}),
      ...(m.sourcePage !== undefined ? { sourcePage: m.sourcePage } : {}),
    })),
  }
}
