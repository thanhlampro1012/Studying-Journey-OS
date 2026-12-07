/**
 * Thẻ SM-2 trên PostgreSQL (`sm2_cards`). Trạng thái SM-2 ban đầu do DEFAULT của DB đặt;
 * RLS đảm bảo mỗi người chỉ thấy thẻ của mình nên không cần lọc user_id ở client.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { NewReviewCardSchema, ReviewCardSchema, ReviewResultSchema } from '@/types/cards'
import { EntityNotFoundError, type CardRepository } from '../IRepository'
import { readPages } from './readPages'
import { unwrap } from './unwrap'

const COLUMNS =
  'id, subject_id, source_type, source_ref_id, source_page, front_md, back_md, ease_factor, interval_days, repetitions, next_review_at, last_reviewed_at, created_at'

export const CardRowSchema = z
  .object({
    id: z.string(),
    subject_id: z.string().nullable(),
    source_type: z.string(),
    source_ref_id: z.string().nullable(),
    source_page: z.number().nullable(),
    front_md: z.string(),
    back_md: z.string(),
    ease_factor: z.union([z.number(), z.string()]), // NUMERIC có thể về dạng chuỗi
    interval_days: z.number(),
    repetitions: z.number(),
    next_review_at: z.string(),
    last_reviewed_at: z.string().nullable(),
    created_at: z.string(),
  })
  .transform((r) =>
    ReviewCardSchema.parse({
      id: r.id,
      subjectId: r.subject_id,
      sourceType: r.source_type,
      sourceRefId: r.source_ref_id,
      sourcePage: r.source_page,
      frontMd: r.front_md,
      backMd: r.back_md,
      easeFactor: Number(r.ease_factor),
      intervalDays: r.interval_days,
      repetitions: r.repetitions,
      nextReviewAt: r.next_review_at,
      lastReviewedAt: r.last_reviewed_at,
      createdAt: r.created_at,
    }),
  )

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function createSupabaseCards(client: SupabaseClient, requireUserId: () => Promise<string>): CardRepository {
  return {
    async list(filter) {
      return readPages(CardRowSchema, (from, to, options) => {
        let query = client.from('sm2_cards').select(COLUMNS, options).order('created_at', { ascending: false }).order('id').range(from, to)
        if (filter?.subjectId) query = query.eq('subject_id', filter.subjectId)
        if (filter?.sourceRefId) query = query.eq('source_ref_id', filter.sourceRefId)
        return query
      })
    },

    async countDue(at) {
      const { count, error } = await client
        .from('sm2_cards')
        .select('id', { count: 'exact', head: true })
        .lte('next_review_at', at.toISOString())
      if (error) throw new Error(error.message)
      return count ?? 0
    },

    async listDue({ at, limit, subjectId }) {
      // Dùng đúng index idx_sm2_user_due (user_id, next_review_at)
      let query = client
        .from('sm2_cards')
        .select(COLUMNS)
        .lte('next_review_at', at.toISOString())
        .order('next_review_at', { ascending: true })
        .limit(limit)
      if (subjectId) query = query.eq('subject_id', subjectId)
      const rows: unknown = unwrap(await query)
      return z.array(CardRowSchema).parse(rows)
    },

    async saveReview(id, result) {
      const r = ReviewResultSchema.parse(result)
      const row: unknown = unwrap(
        await client
          .from('sm2_cards')
          .update({
            ease_factor: r.easeFactor,
            interval_days: r.intervalDays,
            repetitions: r.repetitions,
            next_review_at: r.nextReviewAt,
            last_reviewed_at: r.lastReviewedAt,
          })
          .eq('id', id)
          .select(COLUMNS)
          .maybeSingle(),
      )
      if (row === null) throw new EntityNotFoundError('Card', id)
      return CardRowSchema.parse(row)
    },

    async create(input) {
      const data = NewReviewCardSchema.parse(input)
      const userId = await requireUserId()
      const row: unknown = unwrap(
        await client
          .from('sm2_cards')
          .insert({
            user_id: userId,
            subject_id: data.subjectId,
            source_type: data.sourceType,
            // Cột là UUID: id không đúng định dạng (vd. tài liệu cũ) thì bỏ qua thay vì làm hỏng cả thẻ
            source_ref_id: data.sourceRefId && UUID.test(data.sourceRefId) ? data.sourceRefId : null,
            source_page: data.sourcePage,
            front_md: data.frontMd,
            back_md: data.backMd,
          })
          .select(COLUMNS)
          .single(),
      )
      return CardRowSchema.parse(row)
    },

    async remove(id) {
      unwrap(await client.from('sm2_cards').delete().eq('id', id))
    },
  }
}
