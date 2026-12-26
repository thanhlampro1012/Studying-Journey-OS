/**
 * Exam Cram Mode (Nước rút 7 ngày trước thi) — hàm thuần tổng hợp dữ liệu cấp bách cho mọi môn có kỳ thi <= 7 ngày:
 *  - Số chương còn lại + nhịp học mỗi ngày (`computeDailyPace`)
 *  - Thẻ SM-2 yếu / đến hạn (`easeFactor <= 2.2` hoặc quá hạn / chưa thuộc)
 *  - Lỗi sai chưa khắc phục trong `MistakeVault`
 *  - Chương yếu nhất từ `chapterWeakness()` + tạo đề luyện tập tập trung ngay.
 */
import { chapterWeakness, type ChapterStat } from '@/features/analytics/lib/studyStats'
import type { ReviewCard } from '@/types/cards'
import type { Mistake, Subject } from '@/types/domain'
import type { ExamAttempt, ExamBank, ExamQuestion, NewExamBank } from '@/types/exam'
import { computeDailyPace, type DailyPace } from './dailyPacer'
import { daysUntilExam } from './examCountdown'

export const CRAM_WINDOW_DAYS = 7
export const WEAK_EASE_THRESHOLD = 2.2
export const CRAM_MAX_QUESTIONS = 12
export const CRAM_TIME_LIMIT_MINUTES = 20

export interface CramSubjectPlan {
  subject: Subject
  daysLeft: number
  pace: DailyPace
  weakCards: ReviewCard[]
  dueCardsCount: number
  openMistakes: Mistake[]
  weakChapters: ChapterStat[]
  recommendedBankId: string | null
  priorityScore: number
}

export function isWeakCard(card: Pick<ReviewCard, 'nextReviewAt' | 'easeFactor' | 'repetitions'>, nowMs: number): boolean {
  return Date.parse(card.nextReviewAt) <= nowMs || card.easeFactor <= WEAK_EASE_THRESHOLD || card.repetitions === 0
}

export function buildExamCramPlans(args: {
  subjects: readonly Subject[]
  cards: readonly ReviewCard[]
  mistakes: readonly Mistake[]
  attempts: readonly ExamAttempt[]
  banks?: readonly ExamBank[]
  now: Date
}): CramSubjectPlan[] {
  const { subjects, cards, mistakes, attempts, banks = [], now } = args
  const nowMs = now.getTime()

  const plans: CramSubjectPlan[] = []
  for (const subject of subjects) {
    if (subject.isArchived || !subject.examDate) continue
    const daysLeft = daysUntilExam(subject.examDate, now)
    if (daysLeft < 0 || daysLeft > CRAM_WINDOW_DAYS) continue

    const pace = computeDailyPace(subject, now)
    const subjectCards = cards.filter((c) => c.subjectId === subject.id)
    const weakCards = subjectCards
      .filter((c) => isWeakCard(c, nowMs))
      .sort((a, b) => {
        const aDue = Date.parse(a.nextReviewAt) <= nowMs ? 0 : 1
        const bDue = Date.parse(b.nextReviewAt) <= nowMs ? 0 : 1
        return aDue - bDue || a.easeFactor - b.easeFactor || a.nextReviewAt.localeCompare(b.nextReviewAt)
      })
    const dueCardsCount = subjectCards.filter((c) => Date.parse(c.nextReviewAt) <= nowMs).length

    const openMistakes = mistakes
      .filter((m) => m.subjectId === subject.id && !m.mastered)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    const subjectAttempts = attempts.filter((a) => a.subjectId === subject.id)
    let weakChapters = chapterWeakness(subjectAttempts, 2)
    if (weakChapters.length === 0) weakChapters = chapterWeakness(subjectAttempts, 1)

    const recommendedBankId = banks.find((b) => b.subjectId === subject.id)?.id ?? null

    const urgencyWeight = (CRAM_WINDOW_DAYS + 1 - daysLeft) * 20
    const chapterWeight = pace.chaptersLeft * 10
    const weaknessWeight = weakChapters.filter((c) => c.accuracy < 0.75).length * 12
    const priorityScore = urgencyWeight + chapterWeight + openMistakes.length * 6 + weakCards.length * 2 + weaknessWeight

    plans.push({
      subject,
      daysLeft,
      pace,
      weakCards,
      dueCardsCount,
      openMistakes,
      weakChapters,
      recommendedBankId,
      priorityScore,
    })
  }

  return plans.sort((a, b) => a.daysLeft - b.daysLeft || b.priorityScore - a.priorityScore)
}

/**
 * Tạo bộ đề nước rút tập trung vào các `chapterTag` yếu nhất + lỗi sai chưa khắc phục của môn học.
 * Giữ lại `sourceDocId` / `sourcePage` của câu hỏi và lỗi sai để học sinh bấm nhảy thẳng về trang bài giảng.
 */
export function buildCramPracticeBank(plan: CramSubjectPlan, banks: readonly ExamBank[]): NewExamBank | null {
  const weakTagRank = new Map(plan.weakChapters.map((c, idx) => [c.chapterTag.toLowerCase(), idx]))
  const rankOf = (tag: string) => weakTagRank.get(tag.toLowerCase()) ?? Number.POSITIVE_INFINITY

  const bankQuestions: ExamQuestion[] = banks
    .filter((b) => b.subjectId === plan.subject.id)
    .flatMap((b) => b.questions)
    .filter((q) => (weakTagRank.size > 0 ? weakTagRank.has(q.chapterTag.toLowerCase()) : true))
    .sort((a, b) => rankOf(a.chapterTag) - rankOf(b.chapterTag) || b.difficulty - a.difficulty)

  const seenPrompts = new Set<string>()
  const picked: ExamQuestion[] = []

  const pushUnique = (q: ExamQuestion) => {
    const key = q.promptMd.trim().toLowerCase()
    if (seenPrompts.has(key) || picked.length >= CRAM_MAX_QUESTIONS) return
    seenPrompts.add(key)
    picked.push(q)
  }

  for (const q of bankQuestions) {
    pushUnique({ ...q, id: crypto.randomUUID() })
  }

  const prioritizedMistakes = [...plan.openMistakes].sort(
    (a, b) => rankOf(a.chapterTag) - rankOf(b.chapterTag) || b.createdAt.localeCompare(a.createdAt),
  )
  for (const m of prioritizedMistakes) {
    pushUnique({
      id: crypto.randomUUID(),
      chapterTag: m.chapterTag,
      questionType: 'essay',
      options: [],
      promptMd: `**${m.title}**\n\n${m.problemMd}`,
      correctAnswer: m.correctSolutionMd,
      explanationMd: m.wrongApproachMd ? `Lỗi trước đó: ${m.wrongApproachMd}` : null,
      difficulty: 3,
      ...(m.sourceDocId !== undefined ? { sourceDocId: m.sourceDocId } : {}),
      ...(m.sourcePage !== undefined ? { sourcePage: m.sourcePage } : {}),
    })
  }

  if (picked.length === 0) return null

  const topTags = plan.weakChapters.slice(0, 2).map((c) => c.chapterTag).join(', ')
  return {
    subjectId: plan.subject.id,
    title: topTags ? `Nước rút ${plan.subject.name} · ${topTags}` : `Nước rút ${plan.subject.name}`,
    description: 'Bộ đề tập trung tổng hợp từ chương yếu nhất và Kho lỗi sai chưa khắc phục.',
    timeLimitMinutes: Math.max(10, Math.min(CRAM_TIME_LIMIT_MINUTES, picked.length * 2)),
    sourceType: 'mistake_generated',
    questions: picked,
  }
}
