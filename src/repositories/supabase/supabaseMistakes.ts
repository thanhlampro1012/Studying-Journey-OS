/** Kho lỗi sai trên PostgreSQL (`mistake_vault`), RLS lọc theo user. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { MistakePatchSchema, NewMistakeSchema } from '@/types/domain'
import { EntityNotFoundError, type MistakeRepository } from '../IRepository'
import { MistakeRowSchema } from './mappers'
import { readPages } from './readPages'
import { unwrap } from './unwrap'

const COLUMNS =
  'id, subject_id, source_attempt_id, chapter_tag, title, problem_md, wrong_approach_md, correct_solution_md, root_cause, mastered, source_doc_id, source_page, created_at'
const COLUMNS_LEGACY =
  'id, subject_id, source_attempt_id, chapter_tag, title, problem_md, wrong_approach_md, correct_solution_md, root_cause, mastered, created_at'
const isMissing010Col = (err: { code?: string; message?: string } | null | undefined) =>
  err?.code === '42703' || err?.code === 'PGRST204' || /source_doc_id|source_page/i.test(err?.message ?? '')

/** camelCase -> snake_case, chỉ những trường có mặt trong patch. */
const FIELD_TO_COLUMN = {
  subjectId: 'subject_id',
  chapterTag: 'chapter_tag',
  title: 'title',
  problemMd: 'problem_md',
  wrongApproachMd: 'wrong_approach_md',
  correctSolutionMd: 'correct_solution_md',
  rootCause: 'root_cause',
  mastered: 'mastered',
  sourceDocId: 'source_doc_id',
  sourcePage: 'source_page',
} as const

export function createSupabaseMistakes(client: SupabaseClient, requireUserId: () => Promise<string>): MistakeRepository {
  return {
    async list(filter) {
      const runList = (cols: string) =>
        readPages(MistakeRowSchema, (from, to, options) => {
          let query = client.from('mistake_vault').select(cols, options).order('created_at', { ascending: false }).order('id').range(from, to)
          if (filter?.subjectId) query = query.eq('subject_id', filter.subjectId)
          return query
        })
      try {
        return await runList(COLUMNS)
      } catch (err) {
        if (err instanceof Error && /source_doc_id|source_page|42703|PGRST204/i.test(err.message)) {
          return runList(COLUMNS_LEGACY)
        }
        throw err
      }
    },

    async create(input, id) {
      const d = NewMistakeSchema.parse(input)
      const userId = await requireUserId()
      const baseRow = {
        ...(id && { id }),
        user_id: userId,
        subject_id: d.subjectId,
        source_attempt_id: d.sourceAttemptId,
        chapter_tag: d.chapterTag,
        title: d.title,
        problem_md: d.problemMd,
        wrong_approach_md: d.wrongApproachMd,
        correct_solution_md: d.correctSolutionMd,
        root_cause: d.rootCause,
      }
      const fullRow = {
        ...baseRow,
        ...(d.sourceDocId !== undefined ? { source_doc_id: d.sourceDocId } : {}),
        ...(d.sourcePage !== undefined ? { source_page: d.sourcePage } : {}),
      }
      let cols = COLUMNS
      const primaryRes = await client
        .from('mistake_vault')
        .upsert(fullRow, { onConflict: 'id', ignoreDuplicates: true })
        .select(COLUMNS)
        .maybeSingle()
      let row: unknown
      if (primaryRes.error && isMissing010Col(primaryRes.error)) {
        cols = COLUMNS_LEGACY
        row = unwrap(
          await client
            .from('mistake_vault')
            .upsert(baseRow, { onConflict: 'id', ignoreDuplicates: true })
            .select(COLUMNS_LEGACY)
            .maybeSingle(),
        )
      } else {
        row = unwrap(primaryRes)
      }
      if (row === null && id) {
        const existing = unwrap(await client.from('mistake_vault').select(cols).eq('id', id).single())
        return MistakeRowSchema.parse(existing)
      }
      return MistakeRowSchema.parse(row)
    },

    async update(id, patch) {
      const changes = MistakePatchSchema.parse(patch)
      const row: Record<string, unknown> = {}
      for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
        const value = changes[field as keyof typeof changes]
        if (value !== undefined) row[column] = value
      }
      const primaryRes = await client.from('mistake_vault').update(row).eq('id', id).select(COLUMNS).maybeSingle()
      let updated: unknown
      if (primaryRes.error && isMissing010Col(primaryRes.error)) {
        const { source_doc_id: _d, source_page: _p, ...legacyRow } = row
        updated = unwrap(
          await client.from('mistake_vault').update(legacyRow).eq('id', id).select(COLUMNS_LEGACY).maybeSingle(),
        )
      } else {
        updated = unwrap(primaryRes)
      }
      if (updated === null) throw new EntityNotFoundError('Mistake', id)
      return MistakeRowSchema.parse(updated)
    },

    async remove(id) {
      unwrap(await client.from('mistake_vault').delete().eq('id', id))
    },
  }
}
