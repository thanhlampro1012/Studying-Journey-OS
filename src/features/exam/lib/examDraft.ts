import { z } from 'zod'
import { AnswerValueSchema, type ExamQuestion } from '@/types/exam'
import { finish, isTimeUp, type ExamSession } from './examSession'

const timestamp = z.number().int().nonnegative()
const schema = z.object({
  attemptId: z.uuid(), mistakeIds: z.record(z.string(), z.uuid()), questionIds: z.array(z.string()).min(1), index: z.number().int().nonnegative(),
  answers: z.record(z.string(), AnswerValueSchema), flags: z.record(z.string(), z.boolean()),
  seconds: z.record(z.string(), z.number().nonnegative()), activeSince: timestamp, startedAt: timestamp,
  endsAt: timestamp, finishedAt: timestamp.nullable(), tabSwitches: z.number().int().nonnegative(),
})

export function restoreExamDraft(raw: string | null, questions: ExamQuestion[], now: number): ExamSession | null {
  if (!raw) return null
  try {
    const s = schema.parse(JSON.parse(raw))
    if (s.index >= questions.length || s.questionIds.length !== questions.length ||
        questions.some((q, i) => q.id !== s.questionIds[i] || !s.mistakeIds[q.id]) || s.endsAt < s.startedAt) return null
    return isTimeUp(s, now) ? finish(s, now) : s
  } catch {
    return null
  }
}
