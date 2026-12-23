/**
 * Chấm bài + phân tích sau thi (Post-Mortem). Hàm thuần — test 100%.
 *
 * TẠI SAO có Post-Mortem theo thời gian: điểm số chỉ nói "sai bao nhiêu", còn thời gian từng câu
 * nói "sai vì sao". Câu ngốn 4 phút vẫn sai = hổng kiến thức hoặc sa lầy; câu 10 giây đã sai =
 * đọc ẩu. Hai loại cần cách sửa khác nhau.
 */
import { normalizeVi } from '@/lib/search'
import type { AnswerValue, ExamQuestion, QuestionResult } from '@/types/exam'

/** So khớp câu trả lời ngắn: không dấu, không phân biệt hoa thường, bỏ mọi khoảng trắng. */
export const normalizeShortAnswer = (s: string): string => normalizeVi(s).replace(/\s+/g, '')

export function isAnswered(answer: AnswerValue | undefined): boolean {
  if (answer === null || answer === undefined) return false
  if (typeof answer === 'string') return answer.trim().length > 0
  if (Array.isArray(answer)) return answer.length > 0
  return true
}

/**
 * Đúng / sai cho một câu. Câu tự luận (essay) dùng `selfMark` — người học tự chấm theo đáp án mẫu.
 */
export function gradeQuestion(q: ExamQuestion, answer: AnswerValue | undefined, selfMark = false): boolean {
  if (!isAnswered(answer)) return false
  switch (q.questionType) {
    case 'single_choice':
      return answer === q.correctAnswer
    case 'multi_choice': {
      if (!Array.isArray(answer)) return false
      const given = new Set(answer)
      return given.size === q.correctAnswer.length && q.correctAnswer.every((i) => given.has(i))
    }
    case 'short_answer': {
      if (typeof answer !== 'string') return false
      const accepted = Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer]
      const mine = normalizeShortAnswer(answer)
      return accepted.some((a) => normalizeShortAnswer(a) === mine)
    }
    case 'essay':
      return selfMark
  }
}

export interface GradeInput {
  questions: ExamQuestion[]
  answers: Record<string, AnswerValue>
  flags: Record<string, boolean>
  seconds: Record<string, number>
  selfMarks: Record<string, boolean>
}

export interface GradeOutput {
  results: QuestionResult[]
  correctCount: number
  /** Làm tròn 2 chữ số (cột NUMERIC(5,2)). */
  scorePct: number
}

export function gradeAttempt({ questions, answers, flags, seconds, selfMarks }: GradeInput): GradeOutput {
  const results = questions.map((q) => {
    const answer = answers[q.id] ?? null
    return {
      questionId: q.id,
      answer,
      correct: gradeQuestion(q, answer, selfMarks[q.id] ?? false),
      flagged: flags[q.id] ?? false,
      seconds: Math.round(seconds[q.id] ?? 0),
    }
  })
  const correctCount = results.filter((r) => r.correct).length
  const scorePct = questions.length ? Math.round((correctCount / questions.length) * 10_000) / 100 : 0
  return { results, correctCount, scorePct }
}

export interface PostMortem {
  medianSeconds: number
  /** Câu sai mà tốn nhiều thời gian (>= 60 giây và >= 1.5 lần trung vị) — "sa lầy". */
  slowWrong: QuestionResult[]
  /** Câu sai mà làm rất nhanh (< 25% trung vị, đã trả lời) — dấu hiệu đọc ẩu. */
  rushedWrong: QuestionResult[]
  unanswered: number
  /** Câu gắn cờ phân vân mà cuối cùng sai — trực giác nghi ngờ đúng. */
  flaggedWrong: number
  byChapter: Array<{ chapterTag: string; correct: number; total: number }>
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2
}

export function postMortem(questions: ExamQuestion[], results: QuestionResult[]): PostMortem {
  const med = median(results.map((r) => r.seconds))
  const wrong = results.filter((r) => !r.correct)
  const chapters = new Map<string, { correct: number; total: number }>()
  for (const q of questions) {
    const r = results.find((x) => x.questionId === q.id)
    const c = chapters.get(q.chapterTag) ?? { correct: 0, total: 0 }
    chapters.set(q.chapterTag, { correct: c.correct + (r?.correct ? 1 : 0), total: c.total + 1 })
  }
  return {
    medianSeconds: med,
    slowWrong: wrong.filter((r) => r.seconds >= 60 && r.seconds >= med * 1.5).sort((a, b) => b.seconds - a.seconds),
    rushedWrong: wrong.filter((r) => isAnswered(r.answer) && med > 0 && r.seconds < med * 0.25),
    unanswered: results.filter((r) => !isAnswered(r.answer)).length,
    flaggedWrong: wrong.filter((r) => r.flagged).length,
    // Chương yếu nhất lên đầu
    byChapter: [...chapters].map(([chapterTag, v]) => ({ chapterTag, ...v })).sort((a, b) => a.correct / a.total - b.correct / b.total),
  }
}

/** Đáp án đúng dạng chữ để hiển thị trong phần xem lại. */
export function correctAnswerText(q: ExamQuestion): string {
  switch (q.questionType) {
    case 'single_choice':
      return q.options[q.correctAnswer] ?? '?'
    case 'multi_choice':
      return q.correctAnswer.map((i) => q.options[i] ?? '?').join(' · ')
    case 'short_answer':
      return Array.isArray(q.correctAnswer) ? q.correctAnswer.join(' / ') : q.correctAnswer
    case 'essay':
      return q.correctAnswer
  }
}
