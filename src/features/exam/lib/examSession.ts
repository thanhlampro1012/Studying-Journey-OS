/**
 * Trạng thái một lượt thi — reducer thuần, mọi hàm nhận `now` (ms) từ ngoài vào.
 *
 * Thời gian từng câu được cộng dồn theo MỐC: mỗi lần rời câu, cộng (now - activeSince) cho câu đó.
 * Không đếm bằng setInterval nên không trôi khi tab bị trình duyệt bóp timer; hết giờ được
 * tính theo `endsAt` tuyệt đối (giống đồng hồ Focus Dock).
 */
import type { AnswerValue, ExamQuestion } from '@/types/exam'
import { isAnswered } from './examGrader'

export interface ExamSession {
  attemptId: string
  mistakeIds: Record<string, string>
  questionIds: string[]
  index: number
  answers: Record<string, AnswerValue>
  flags: Record<string, boolean>
  seconds: Record<string, number>
  activeSince: number
  startedAt: number
  endsAt: number
  tabSwitches: number
  finishedAt: number | null
}

export function startExam(questions: ExamQuestion[], timeLimitMinutes: number, now: number, attemptId = crypto.randomUUID()): ExamSession {
  return {
    attemptId,
    mistakeIds: Object.fromEntries(questions.map((q) => [q.id, crypto.randomUUID()])),
    questionIds: questions.map((q) => q.id),
    index: 0,
    answers: {},
    flags: {},
    seconds: {},
    activeSince: now,
    startedAt: now,
    endsAt: now + timeLimitMinutes * 60_000,
    tabSwitches: 0,
    finishedAt: null,
  }
}

export const currentId = (s: ExamSession): string | undefined => s.questionIds[s.index]

/** Cộng thời gian đang làm vào câu hiện tại (không vượt quá giờ kết thúc). */
function accrue(s: ExamSession, now: number): ExamSession {
  const id = currentId(s)
  const until = Math.min(now, s.endsAt)
  if (!id || s.finishedAt !== null || until <= s.activeSince) return { ...s, activeSince: Math.max(s.activeSince, until) }
  return { ...s, seconds: { ...s.seconds, [id]: (s.seconds[id] ?? 0) + (until - s.activeSince) / 1000 }, activeSince: until }
}

export function goTo(s: ExamSession, index: number, now: number): ExamSession {
  if (s.finishedAt !== null) return s
  const target = Math.max(0, Math.min(index, s.questionIds.length - 1))
  return { ...accrue(s, now), index: target }
}

export function setAnswer(s: ExamSession, questionId: string, value: AnswerValue): ExamSession {
  if (s.finishedAt !== null) return s
  return { ...s, answers: { ...s.answers, [questionId]: value } }
}

/** Chọn / bỏ chọn một phương án của câu nhiều đáp án (giữ mảng đã sắp xếp). */
export function toggleOption(s: ExamSession, questionId: string, option: number): ExamSession {
  const prev = s.answers[questionId]
  const list = Array.isArray(prev) ? prev : []
  const next = list.includes(option) ? list.filter((i) => i !== option) : [...list, option].sort((a, b) => a - b)
  return setAnswer(s, questionId, next.length ? next : null)
}

export function toggleFlag(s: ExamSession, questionId: string): ExamSession {
  if (s.finishedAt !== null) return s
  return { ...s, flags: { ...s.flags, [questionId]: !s.flags[questionId] } }
}

export function recordTabSwitch(s: ExamSession): ExamSession {
  return s.finishedAt !== null ? s : { ...s, tabSwitches: s.tabSwitches + 1 }
}

export function finish(s: ExamSession, now: number): ExamSession {
  if (s.finishedAt !== null) return s
  return { ...accrue(s, now), finishedAt: Math.min(now, s.endsAt) }
}

export const remainingMs = (s: ExamSession, now: number): number => Math.max(0, s.endsAt - now)
export const isTimeUp = (s: ExamSession, now: number): boolean => now >= s.endsAt

export function unansweredCount(s: ExamSession): number {
  return s.questionIds.filter((id) => !isAnswered(s.answers[id])).length
}

export const durationSeconds = (s: ExamSession): number => Math.round(((s.finishedAt ?? s.startedAt) - s.startedAt) / 1000)
