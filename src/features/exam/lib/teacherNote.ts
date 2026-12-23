/**
 * Điểm thang 10 và lời phê sau khi chấm. Lời phê ghép từ số liệu của chính bài thi đó
 * (chương yếu, câu làm vội, câu bỏ trống, so với lần trước), không có câu khen chê chung chung.
 */
import type { ExamAttempt } from '@/types/exam'
import { postMortem } from './examGrader'

/** 73.33% -> "7,3"; 100% -> "10". */
export function scoreOutOfTen(scorePct: number): string {
  return String(Math.round(scorePct) / 10).replace('.', ',')
}

/** Mực đỏ cho mọi điểm, chỉ đổi lời. Ngưỡng theo cách xếp loại quen thuộc. */
function opening(scorePct: number): string {
  if (scorePct >= 95) return 'Làm tốt lắm.'
  if (scorePct >= 80) return 'Bài làm chắc tay.'
  if (scorePct >= 65) return 'Khá, còn vài chỗ hở.'
  if (scorePct >= 50) return 'Qua, nhưng chưa vững.'
  return 'Phần này phải học lại.'
}

const listNumbers = (numbers: number[]) => (numbers.length > 3 ? `${numbers.slice(0, 3).join(', ')} và ${numbers.length - 3} câu nữa` : numbers.join(', '))

type Graded = Pick<ExamAttempt, 'scorePct' | 'snapshot' | 'tabSwitchWarnings' | 'mode'>

/** Tối đa ba câu: nhận xét chung, rồi hai điều đáng sửa nhất. */
export function teacherNote(attempt: Graded, previousPct: number | null = null): string {
  const { questions, results } = attempt.snapshot
  const pm = postMortem(questions, results)
  const numberOf = (id: string) => questions.findIndex((q) => q.id === id) + 1
  const weakest = pm.byChapter[0]
  const details: string[] = []

  if (pm.unanswered > 0) details.push(`Bỏ trống ${pm.unanswered} câu, lần sau cứ viết thử.`)
  if (weakest && pm.byChapter.length > 1 && weakest.correct / weakest.total < 0.6) details.push(`Yếu nhất phần ${weakest.chapterTag}.`)
  if (pm.rushedWrong.length) details.push(`Câu ${listNumbers(pm.rushedWrong.map((r) => numberOf(r.questionId)))} làm vội nên sai.`)
  if (pm.slowWrong.length) details.push(`Câu ${listNumbers(pm.slowWrong.map((r) => numberOf(r.questionId)))} mất nhiều thời gian quá.`)
  if (attempt.mode === 'boss_fight' && attempt.tabSwitchWarnings > 0) details.push(`Rời phòng thi ${attempt.tabSwitchWarnings} lần.`)
  if (previousPct !== null && attempt.scorePct - previousPct >= 5) details.unshift(`Tiến bộ ${scoreOutOfTen(attempt.scorePct - previousPct)} điểm so với lần trước.`)

  return [opening(attempt.scorePct), ...details.slice(0, 2)].join(' ')
}

/** 65 giây -> "1 phút 5 giây". */
export function spokenSeconds(seconds: number): string {
  const total = Math.round(seconds)
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return [minutes ? `${minutes} phút` : '', rest || !minutes ? `${rest} giây` : ''].filter(Boolean).join(' ')
}
