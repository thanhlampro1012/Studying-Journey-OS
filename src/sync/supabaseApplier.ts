/**
 * Gửi một mutation lên Supabase. Mọi thao tác đều IDEMPOTENT (gửi lại do mất phản hồi cũng không sai):
 * - insert: id do client tạo + `upsert ... ignoreDuplicates` -> lần 2 không tạo bản trùng.
 * - update ghi chú: chỉ ghi khi `updated_at` trên server vẫn bằng mốc client đã thấy (optimistic concurrency).
 *   Server đã đổi (sửa ở thiết bị khác) -> KHÔNG ghi đè; lưu bản của client thành ghi chú "(Conflict Copy)".
 *   Bản sao dùng id = id của mutation, nên gửi lại cũng không tạo 2 bản sao.
 * - thẻ ôn / lỗi sai / môn học: last-write-wins (xung đột hiếm và vô hại: lịch ôn, cờ "đã khắc phục", số chương).
 * - delete: xóa theo id; gửi lại khi bản ghi đã mất cũng không lỗi (DELETE 0 dòng vẫn thành công).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { extractWikiLinks } from '@/lib/wikiLinks'
import { ReviewCardSchema, ReviewResultSchema } from '@/types/cards'
import { ExamAttemptSchema, ExamBankSchema } from '@/types/exam'
import { AlgoProblemPatchSchema, AlgoProblemSchema, FocusSessionSchema, MistakePatchSchema, MistakeSchema, NotePatchSchema, NoteSchema, SubjectPatchSchema, SubjectSchema, TaskSchema, TimetableSlotSchema } from '@/types/domain'
import { EntityNotFoundError, type IRepository } from '@/repositories/IRepository'
import { newFocusSessionToRow, newSubjectToRow } from '@/repositories/supabase/mappers'
import { UUID } from '@/repositories/supabase/supabaseCards'
import { unwrap } from '@/repositories/supabase/unwrap'
import type { QueuedMutation } from './lib/mutation'
import type { Applier, ApplyResult } from './syncEngine'

const NOTE_COLUMNS = 'id, subject_id, title, content_md, updated_at'
const NoteServerRow = z.object({
  id: z.string(),
  subject_id: z.string().nullable(),
  title: z.string(),
  content_md: z.string(),
  updated_at: z.string(),
})

export const CONFLICT_SUFFIX = ' (Conflict Copy)'

function notePatchToRow(payload: Record<string, unknown>): Record<string, unknown> {
  const p = NotePatchSchema.parse(payload)
  const row: Record<string, unknown> = {}
  if (p.subjectId !== undefined) row.subject_id = p.subjectId
  if (p.title !== undefined) row.title = p.title
  if (p.tags !== undefined) row.tags = p.tags
  if (p.contentMd !== undefined) {
    row.content_md = p.contentMd
    row.wiki_links = extractWikiLinks(p.contentMd)
  }
  return row
}

export function createSupabaseApplier(client: SupabaseClient, inner: IRepository, requireUserId: () => Promise<string>): Applier {
  async function applyNoteUpdate(m: QueuedMutation): Promise<ApplyResult> {
    const row = notePatchToRow(m.payload)
    const touchesContent = 'content_md' in row
    let query = client.from('notes').update(row).eq('id', m.recordId)
    // Chỉ kiểm tra xung đột khi sửa NỘI DUNG; đổi tiêu đề/tag/môn là trường ngắn -> last-write-wins
    if (touchesContent && m.baseUpdatedAt) query = query.eq('updated_at', m.baseUpdatedAt)
    const updated: unknown = unwrap(await query.select(NOTE_COLUMNS).maybeSingle())
    if (updated !== null) return { kind: 'applied', serverUpdatedAt: NoteServerRow.parse(updated).updated_at }

    const currentRaw: unknown = unwrap(await client.from('notes').select(NOTE_COLUMNS).eq('id', m.recordId).maybeSingle())
    if (!touchesContent) return { kind: 'gone' } // không đụng nội dung mà không tìm thấy -> đã bị xóa ở nơi khác
    const current = currentRaw === null ? null : NoteServerRow.parse(currentRaw)
    const contentMd = String(row.content_md)
    if (current && current.content_md === contentMd) {
      // Thiết bị khác đã lưu đúng nội dung này -> chỉ còn các trường khác
      const rest = { ...row }
      delete rest.content_md
      delete rest.wiki_links
      if (Object.keys(rest).length) unwrap(await client.from('notes').update(rest).eq('id', m.recordId))
      return { kind: 'applied' }
    }
    const title = `${String(row.title ?? current?.title ?? 'Ghi chú')}${CONFLICT_SUFFIX}`
    unwrap(
      await client.from('notes').upsert(
        {
          id: m.id,
          user_id: await requireUserId(),
          subject_id: row.subject_id ?? current?.subject_id ?? null,
          title,
          content_md: contentMd,
          tags: row.tags ?? [],
          wiki_links: extractWikiLinks(contentMd),
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    )
    return { kind: 'conflict-copy', copyId: m.id, title }
  }

  return async function apply(m) {
    try {
      switch (m.entity) {
        case 'exam_attempts': {
          const attempt = ExamAttemptSchema.parse(m.payload)
          if (m.op !== 'insert' || attempt.id !== m.recordId) throw new Error('Lượt thi không hợp lệ')
          await inner.exams.saveAttempt(attempt, attempt.id)
          return { kind: 'applied' }
        }
        case 'exam_banks': {
          if (m.op === 'delete') {
            await inner.exams.removeBank(m.recordId)
            return { kind: 'applied' }
          }
          const b = ExamBankSchema.parse(m.payload)
          if (m.op === 'insert') {
            unwrap(
              await client.from('exam_banks').upsert(
                {
                  id: b.id,
                  user_id: await requireUserId(),
                  subject_id: b.subjectId,
                  title: b.title,
                  description: b.description,
                  time_limit_minutes: b.timeLimitMinutes,
                  source_type: b.sourceType,
                },
                { onConflict: 'id', ignoreDuplicates: true },
              ),
            )
          }
          await inner.exams.updateBank(m.recordId, b)
          return { kind: 'applied' }
        }
        case 'algo_problems': {
          if (m.op === 'update') {
            await inner.algoProblems.update(m.recordId, AlgoProblemPatchSchema.parse(m.payload))
            return { kind: 'applied' }
          }
          if (m.op === 'delete') {
            unwrap(await client.from('algo_problems').delete().eq('id', m.recordId))
            return { kind: 'applied' }
          }
          const p = AlgoProblemSchema.parse(m.payload)
          unwrap(
            await client.from('algo_problems').upsert(
              {
                id: p.id,
                user_id: await requireUserId(),
                platform: p.platform,
                external_id: p.externalId,
                title: p.title,
                url: p.url,
                rating: p.rating,
                status: p.status,
                tags: p.tags,
                time_complexity: p.timeComplexity,
                space_complexity: p.spaceComplexity,
                snippet_code: p.snippetCode,
                notes_md: p.notesMd,
                wrong_attempts: p.wrongAttempts,
                solved_at: p.solvedAt,
              },
              { onConflict: 'id', ignoreDuplicates: true },
            ),
          )
          return { kind: 'applied' }
        }
        case 'timetable_slots': {
          if (m.op === 'delete') await inner.timetable.remove(m.recordId)
          else await inner.timetable.save(TimetableSlotSchema.parse(m.payload), m.op === 'insert')
          return { kind: 'applied' }
        }
        case 'notes': {
          if (m.op === 'delete') {
            unwrap(await client.from('notes').delete().eq('id', m.recordId))
            return { kind: 'applied' }
          }
          if (m.op === 'update') return await applyNoteUpdate(m)
          const n = NoteSchema.omit({ updatedAt: true, wikiLinks: true }).parse(m.payload)
          unwrap(
            await client.from('notes').upsert(
              {
                id: n.id,
                user_id: await requireUserId(),
                subject_id: n.subjectId,
                title: n.title,
                content_md: n.contentMd,
                tags: n.tags,
                wiki_links: extractWikiLinks(n.contentMd),
              },
              { onConflict: 'id', ignoreDuplicates: true },
            ),
          )
          return { kind: 'applied' }
        }
        case 'focus_sessions': {
          const s = FocusSessionSchema.parse(m.payload)
          const row = { ...newFocusSessionToRow(s, await requireUserId()), id: s.id }
          unwrap(await client.from('focus_sessions').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
          return { kind: 'applied' }
        }
        case 'sm2_cards': {
          if (m.op === 'update') {
            await inner.cards.saveReview(m.recordId, ReviewResultSchema.parse(m.payload))
            return { kind: 'applied' }
          }
          if (m.op === 'delete') {
            unwrap(await client.from('sm2_cards').delete().eq('id', m.recordId))
            return { kind: 'applied' }
          }
          const c = ReviewCardSchema.parse(m.payload)
          const row = {
            id: c.id,
            user_id: await requireUserId(),
            subject_id: c.subjectId,
            source_type: c.sourceType,
            source_ref_id: c.sourceRefId && UUID.test(c.sourceRefId) ? c.sourceRefId : null,
            source_page: c.sourcePage,
            front_md: c.frontMd,
            back_md: c.backMd,
            ease_factor: c.easeFactor,
            interval_days: c.intervalDays,
            repetitions: c.repetitions,
            next_review_at: c.nextReviewAt,
            last_reviewed_at: c.lastReviewedAt,
          }
          unwrap(await client.from('sm2_cards').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
          return { kind: 'applied' }
        }
        case 'mistake_vault': {
          if (m.op === 'update') {
            await inner.mistakes.update(m.recordId, MistakePatchSchema.parse(m.payload))
            return { kind: 'applied' }
          }
          if (m.op === 'delete') {
            unwrap(await client.from('mistake_vault').delete().eq('id', m.recordId))
            return { kind: 'applied' }
          }
          const x = MistakeSchema.parse(m.payload)
          const row = {
            id: x.id,
            user_id: await requireUserId(),
            subject_id: x.subjectId,
            source_attempt_id: x.sourceAttemptId,
            chapter_tag: x.chapterTag,
            title: x.title,
            problem_md: x.problemMd,
            wrong_approach_md: x.wrongApproachMd,
            correct_solution_md: x.correctSolutionMd,
            root_cause: x.rootCause,
            mastered: x.mastered,
            ...(x.sourceDocId !== undefined ? { source_doc_id: x.sourceDocId } : {}),
            ...(x.sourcePage !== undefined ? { source_page: x.sourcePage } : {}),
          }
          unwrap(await client.from('mistake_vault').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
          return { kind: 'applied' }
        }
        case 'study_tasks': {
          if (m.op === 'delete') await inner.tasks.remove(m.recordId)
          else await inner.tasks.save(TaskSchema.parse(m.payload), m.op === 'insert')
          return { kind: 'applied' }
        }
        case 'subjects': {
          if (m.op === 'update') {
            await inner.subjects.update(m.recordId, SubjectPatchSchema.parse(m.payload))
            return { kind: 'applied' }
          }
          if (m.op === 'delete') return { kind: 'applied' } // app không xóa môn (chỉ lưu trữ) — phòng hờ
          const s = SubjectSchema.parse(m.payload)
          const row = { ...newSubjectToRow(s, await requireUserId()), id: s.id, xp: s.xp, is_archived: s.isArchived }
          unwrap(await client.from('subjects').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
          return { kind: 'applied' }
        }
      }
    } catch (error) {
      if (error instanceof EntityNotFoundError) return { kind: 'gone' }
      throw error
    }
  }
}
