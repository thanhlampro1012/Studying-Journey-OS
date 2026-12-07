/**
 * Đề thi trên PostgreSQL: `exam_banks` (đề) + `exam_questions` (câu, đáp án JSONB) + `exam_attempts`
 * (snapshot bất biến JSONB). RLS lọc theo user ở mọi bảng.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { ExamAttemptSchema, ExamBankSchema, NewExamAttemptSchema, NewExamBankSchema, type ExamQuestion } from '@/types/exam'
import type { ExamRepository } from '../IRepository'
import { readPages } from './readPages'
import { unwrap } from './unwrap'

const BANK_COLUMNS =
  'id, subject_id, title, description, time_limit_minutes, source_type, created_at, exam_questions(id, chapter_tag, question_type, prompt_md, options_json, correct_answer_json, explanation_md, difficulty, created_at)'
const ATTEMPT_COLUMNS =
  'id, bank_id, subject_id, mode, score_pct, correct_count, total_questions, duration_seconds, tab_switch_warnings, snapshot_json, completed_at'

const QuestionRow = z.object({
  id: z.string(),
  chapter_tag: z.string(),
  question_type: z.string(),
  prompt_md: z.string(),
  options_json: z.unknown(),
  correct_answer_json: z.unknown(),
  explanation_md: z.string().nullable(),
  difficulty: z.number(),
  created_at: z.string(),
})

export const BankRowSchema = z
  .object({
    id: z.string(),
    subject_id: z.string().nullable(),
    title: z.string(),
    description: z.string().nullable(),
    time_limit_minutes: z.number(),
    source_type: z.string(),
    created_at: z.string(),
    exam_questions: z.array(QuestionRow),
  })
  .transform((r) =>
    ExamBankSchema.parse({
      id: r.id,
      subjectId: r.subject_id,
      title: r.title,
      description: r.description,
      timeLimitMinutes: r.time_limit_minutes,
      sourceType: r.source_type,
      createdAt: r.created_at,
      // Giữ thứ tự câu như lúc tạo
      questions: [...r.exam_questions]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((q) => ({
          id: q.id,
          chapterTag: q.chapter_tag,
          questionType: q.question_type,
          promptMd: q.prompt_md,
          options: q.options_json,
          correctAnswer: q.correct_answer_json,
          explanationMd: q.explanation_md,
          difficulty: q.difficulty,
        })),
    }),
  )

export const AttemptRowSchema = z
  .object({
    id: z.string(),
    bank_id: z.string().nullable(),
    subject_id: z.string().nullable(),
    mode: z.string(),
    score_pct: z.union([z.number(), z.string()]),
    correct_count: z.number(),
    total_questions: z.number(),
    duration_seconds: z.number(),
    tab_switch_warnings: z.number(),
    snapshot_json: z.unknown(),
    completed_at: z.string(),
  })
  .transform((r) =>
    ExamAttemptSchema.parse({
      id: r.id,
      bankId: r.bank_id,
      subjectId: r.subject_id,
      mode: r.mode,
      scorePct: Number(r.score_pct),
      correctCount: r.correct_count,
      totalQuestions: r.total_questions,
      durationSeconds: r.duration_seconds,
      tabSwitchWarnings: r.tab_switch_warnings,
      snapshot: r.snapshot_json,
      completedAt: r.completed_at,
    }),
  )

const questionToRow = (q: ExamQuestion, userId: string, bankId: string, index: number) => ({
  user_id: userId,
  bank_id: bankId,
  chapter_tag: q.chapterTag,
  question_type: q.questionType,
  prompt_md: q.promptMd,
  options_json: q.options,
  correct_answer_json: q.correctAnswer,
  explanation_md: q.explanationMd,
  difficulty: q.difficulty,
  // created_at tăng dần theo thứ tự câu -> đọc lại đúng thứ tự
  created_at: new Date(Date.now() + index).toISOString(),
})

export function createSupabaseExams(client: SupabaseClient, requireUserId: () => Promise<string>): ExamRepository {
  const getBank = async (id: string) => {
    const row: unknown = unwrap(await client.from('exam_banks').select(BANK_COLUMNS).eq('id', id).maybeSingle())
    return row === null ? null : BankRowSchema.parse(row)
  }

  return {
    async listBanks() {
      const rows: unknown = unwrap(await client.from('exam_banks').select(BANK_COLUMNS).order('created_at', { ascending: false }))
      return z.array(BankRowSchema).parse(rows)
    },

    getBank,

    async createBank(input) {
      const d = NewExamBankSchema.parse(input)
      const userId = await requireUserId()
      const bank = unwrap(
        await client
          .from('exam_banks')
          .insert({ user_id: userId, subject_id: d.subjectId, title: d.title, description: d.description, time_limit_minutes: d.timeLimitMinutes, source_type: d.sourceType })
          .select('id')
          .single(),
      ) as { id: string }
      const inserted = await client.from('exam_questions').insert(d.questions.map((q, i) => questionToRow(q, userId, bank.id, i)))
      if (inserted.error) {
        await client.from('exam_banks').delete().eq('id', bank.id) // không để lại đề rỗng
        throw new Error(inserted.error.message)
      }
      const created = await getBank(bank.id)
      if (!created) throw new Error('Không đọc lại được đề vừa tạo')
      return created
    },

    async updateBank(id, input) {
      const bank = NewExamBankSchema.parse(input)
      unwrap(await client.rpc('update_study_exam', { p_id: id, p_bank: bank }))
      const updated = await getBank(id)
      if (!updated) throw new Error('Đề đã bị xóa')
      return updated
    },
    async removeBank(id) {
      unwrap(await client.from('exam_banks').delete().eq('id', id)) // câu hỏi xóa theo ON DELETE CASCADE
    },

    async saveAttempt(input, attemptId) {
      const a = NewExamAttemptSchema.parse(input)
      const userId = await requireUserId()
      const row: unknown = unwrap(
        await client
          .from('exam_attempts')
          .upsert({
            ...(attemptId && { id: attemptId }),
            user_id: userId,
            bank_id: a.bankId,
            subject_id: a.subjectId,
            mode: a.mode,
            score_pct: a.scorePct,
            correct_count: a.correctCount,
            total_questions: a.totalQuestions,
            duration_seconds: a.durationSeconds,
            tab_switch_warnings: a.tabSwitchWarnings,
            snapshot_json: a.snapshot,
            time_per_question_json: Object.fromEntries(a.snapshot.results.map((r) => [r.questionId, r.seconds])),
            completed_at: a.completedAt,
          }, { onConflict: 'id', ignoreDuplicates: true })
          .select(ATTEMPT_COLUMNS)
          .maybeSingle(),
      )
      if (row === null && attemptId) {
        const existing = unwrap(await client.from('exam_attempts').select(ATTEMPT_COLUMNS).eq('id', attemptId).single())
        return AttemptRowSchema.parse(existing)
      }
      return AttemptRowSchema.parse(row)
    },

    async getAttempt(id) {
      const row: unknown = unwrap(await client.from('exam_attempts').select(ATTEMPT_COLUMNS).eq('id', id).maybeSingle())
      return row === null ? null : AttemptRowSchema.parse(row)
    },

    async listAttempts(filter) {
      return readPages(AttemptRowSchema, (from, to, options) => {
        let query = client.from('exam_attempts').select(ATTEMPT_COLUMNS, options)
          .order('completed_at', { ascending: false }).order('id').range(from, to)
        if (filter?.bankId) query = query.eq('bank_id', filter.bankId)
        if (filter?.subjectId) query = query.eq('subject_id', filter.subjectId)
        return query
      }, filter?.limit)
    },
  }
}
