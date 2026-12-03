/**
 * Lịch sử học mẫu cho Demo Mode: ~4 tháng phiên tập trung (heatmap, streak) + 2 lượt thi thử
 * (Readiness Score có dữ liệu thật). Sinh TƯƠNG ĐỐI theo ngày mở Demo để luôn trông "gần đây".
 *
 * Dùng bộ sinh số giả ngẫu nhiên có seed cố định (mulberry32): cùng `now` -> cùng dữ liệu,
 * nên test lặp lại được và hai lần "Đặt lại demo" trong cùng ngày cho kết quả giống nhau.
 */
import { gradeAttempt } from '@/features/exam/lib/examGrader'
import type { FocusSession, Subject } from '@/types/domain'
import type { AnswerValue, ExamAttempt, ExamBank, ExamQuestion } from '@/types/exam'

export const DEMO_HISTORY_DAYS = 120

/** PRNG 32-bit nhỏ gọn, đủ tốt cho dữ liệu mẫu (không dùng cho bảo mật). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

const startOfLocalDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

export function demoFocusSessions(subjects: readonly Subject[], now: Date, days = DEMO_HISTORY_DAYS): FocusSession[] {
  const rand = mulberry32(20_261_203)
  const today = startOfLocalDay(now)
  const sessions: FocusSession[] = []
  for (let back = days; back >= 1; back--) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back)
    const weekend = day.getDay() === 0 || day.getDay() === 6
    // Một đợt nghỉ ~1 tuần giữa kỳ cho giống thật
    if (back > 54 && back < 62) continue
    if (rand() > (weekend ? 0.45 : 0.72)) continue
    const count = 1 + Math.floor(rand() * 3)
    let hour = 8 + Math.floor(rand() * 6)
    for (let i = 0; i < count && hour < 23; i++) {
      const planned = rand() < 0.6 ? 25 : 50
      const actual = Math.max(5, planned - Math.floor(rand() * 6))
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, Math.floor(rand() * 50))
      const subject = subjects[Math.floor(rand() * subjects.length)]
      sessions.push({
        id: `demo_fs_${back}_${i}`,
        subjectId: subject?.id ?? null,
        mode: 'pomodoro',
        presetName: null,
        plannedMinutes: planned,
        actualMinutes: actual,
        audioMix: null,
        microLogDone: null,
        microLogNext: null,
        startedAt: start.toISOString(),
        endedAt: new Date(start.getTime() + actual * 60_000).toISOString(),
      })
      hour += 1 + Math.floor(rand() * 3)
    }
  }
  return sessions
}

/** Đáp án đúng / sai hợp lệ cho từng loại câu (để chấm bằng đúng hàm chấm thật). */
function answerFor(q: ExamQuestion, correct: boolean): AnswerValue {
  switch (q.questionType) {
    case 'single_choice':
      return correct ? q.correctAnswer : (q.correctAnswer + 1) % q.options.length
    case 'multi_choice':
      return correct ? [...q.correctAnswer] : [q.correctAnswer[0] ?? 0]
    case 'short_answer':
      return correct ? (Array.isArray(q.correctAnswer) ? (q.correctAnswer[0] ?? '') : q.correctAnswer) : '—'
    case 'essay':
      return 'Bài làm mẫu'
  }
}

function demoAttempt(bank: ExamBank, id: string, correctCount: number, completedAt: Date, mode: ExamAttempt['mode']): ExamAttempt {
  const rand = mulberry32(id.length * 7919 + correctCount)
  const answers: Record<string, AnswerValue> = {}
  const selfMarks: Record<string, boolean> = {}
  const seconds: Record<string, number> = {}
  bank.questions.forEach((q, i) => {
    const ok = i < correctCount
    answers[q.id] = answerFor(q, ok)
    selfMarks[q.id] = ok
    seconds[q.id] = 25 + Math.floor(rand() * 70)
  })
  const graded = gradeAttempt({ questions: bank.questions, answers, flags: {}, seconds, selfMarks })
  const durationSeconds = Object.values(seconds).reduce((s, x) => s + x, 0)
  return {
    id,
    bankId: bank.id,
    subjectId: bank.subjectId,
    mode,
    scorePct: graded.scorePct,
    correctCount: graded.correctCount,
    totalQuestions: bank.questions.length,
    durationSeconds,
    tabSwitchWarnings: 0,
    snapshot: { bankTitle: bank.title, questions: bank.questions, results: graded.results },
    completedAt: completedAt.toISOString(),
  }
}

/** 2 lượt thi đề demo: 12 ngày trước (yếu) và 2 ngày trước (tiến bộ). */
export function demoExamAttempts(bank: ExamBank | undefined, now: Date): ExamAttempt[] {
  if (!bank || bank.questions.length === 0) return []
  const n = bank.questions.length
  const day = (back: number, hour: number) => {
    const d = startOfLocalDay(now)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, hour)
  }
  return [
    demoAttempt(bank, 'demo_attempt_1', Math.round(n * 0.5), day(12, 20), 'normal'),
    demoAttempt(bank, 'demo_attempt_2', Math.round(n * 0.75), day(2, 21), 'boss_fight'),
  ]
}
