/**
 * Applier gửi mutation lên Supabase — test bằng client giả ghi lại từng lệnh (không cần server).
 * Tập trung vào nhánh thẻ ôn / lỗi sai tạo & xóa offline (0.13.0) và quy tắc idempotent.
 */
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { EntityNotFoundError, type IRepository } from '@/repositories/IRepository'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createSupabaseApplier } from '@/sync/supabaseApplier'
import { newMutation, type QueuedMutation } from '@/sync/lib/mutation'
import { freshCardState } from '@/types/cards'

interface Call {
  table: string
  steps: [string, ...unknown[]][]
}

/** Client giả: mỗi `from()` ghi lại chuỗi lệnh; `await` trả kết quả đặt sẵn. */
function fakeClient(result: { data: unknown; error: { message: string; code?: string } | null; status?: number } = { data: null, error: null }) {
  const calls: Call[] = []
  const client = {
    from(table: string) {
      const call: Call = { table, steps: [] }
      calls.push(call)
      const builder: Record<string, unknown> = {
        // oxlint-disable-next-line unicorn/no-thenable -- cố ý: query builder thật của Supabase cũng là thenable (await trực tiếp)
        then: (resolve: (v: unknown) => unknown) => resolve(result),
      }
      for (const name of ['upsert', 'delete', 'eq', 'update', 'select', 'maybeSingle']) {
        builder[name] = (...args: unknown[]) => {
          call.steps.push([name, ...args])
          return builder
        }
      }
      return builder
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

function fakeInner() {
  const saveReview = vi.fn(async () => ({}))
  const updateMistake = vi.fn(async () => ({}))
  const inner = { cards: { saveReview }, mistakes: { update: updateMistake }, subjects: { update: vi.fn() } } as unknown as IRepository
  return { inner, saveReview, updateMistake }
}

const USER = '11111111-1111-4111-8111-111111111111'
const CARD_ID = '22222222-2222-4222-8222-222222222222'
const DOC_ID = '33333333-3333-4333-8333-333333333333'
const at = new Date('2026-12-07T10:00:00.000Z')
const mutation = (input: Parameters<typeof newMutation>[0]): QueuedMutation => newMutation(input, at)

const card = (sourceRefId: string | null) => ({
  id: CARD_ID,
  subjectId: 's1',
  sourceType: 'pdf_capture',
  sourceRefId,
  sourcePage: 12,
  frontMd: 'TCP?',
  backMd: '3-way handshake',
  ...freshCardState(at),
})

describe('supabaseApplier — thẻ ôn', () => {
  it('insert: upsert theo id client + ignoreDuplicates (gửi lại không tạo bản trùng), cột snake_case đầy đủ', async () => {
    const { client, calls } = fakeClient()
    const apply = createSupabaseApplier(client, fakeInner().inner, async () => USER)
    const r = await apply(mutation({ entity: 'sm2_cards', op: 'insert', recordId: CARD_ID, payload: card(DOC_ID) }))

    expect(r).toEqual({ kind: 'applied' })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.table).toBe('sm2_cards')
    const [name, row, opts] = calls[0]?.steps[0] ?? []
    expect(name).toBe('upsert')
    expect(row).toEqual({
      id: CARD_ID,
      user_id: USER,
      subject_id: 's1',
      source_type: 'pdf_capture',
      source_ref_id: DOC_ID,
      source_page: 12,
      front_md: 'TCP?',
      back_md: '3-way handshake',
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
      next_review_at: at.toISOString(),
      last_reviewed_at: null,
    })
    expect(opts).toEqual({ onConflict: 'id', ignoreDuplicates: true })
  })

  it('insert: source_ref_id không phải UUID (tài liệu cục bộ) -> null thay vì làm hỏng cả thẻ', async () => {
    const { client, calls } = fakeClient()
    await createSupabaseApplier(client, fakeInner().inner, async () => USER)(
      mutation({ entity: 'sm2_cards', op: 'insert', recordId: CARD_ID, payload: card('local-doc-1') }),
    )
    const row = calls[0]?.steps[0]?.[1]
    expect(row).toMatchObject({ source_ref_id: null })
  })

  it('delete: xóa đúng id; update: chuyển cho repository chấm thẻ', async () => {
    const { client, calls } = fakeClient()
    const { inner, saveReview } = fakeInner()
    const apply = createSupabaseApplier(client, inner, async () => USER)
    await apply(mutation({ entity: 'sm2_cards', op: 'delete', recordId: CARD_ID, payload: {} }))
    expect(calls[0]).toEqual({ table: 'sm2_cards', steps: [['delete'], ['eq', 'id', CARD_ID]] })

    const review = { easeFactor: 2.6, intervalDays: 1, repetitions: 1, nextReviewAt: at.toISOString(), lastReviewedAt: at.toISOString() }
    await apply(mutation({ entity: 'sm2_cards', op: 'update', recordId: CARD_ID, payload: review }))
    expect(saveReview).toHaveBeenCalledWith(CARD_ID, review)
  })

  it('payload hỏng -> ném lỗi (engine đánh dấu failed), KHÔNG gửi gì lên server', async () => {
    const { client, calls } = fakeClient()
    const apply = createSupabaseApplier(client, fakeInner().inner, async () => USER)
    await expect(apply(mutation({ entity: 'sm2_cards', op: 'insert', recordId: CARD_ID, payload: { id: CARD_ID } }))).rejects.toThrow()
    expect(calls).toHaveLength(0)
  })
})

describe('supabaseApplier — lỗi sai', () => {
  const mistake = {
    id: 'm1',
    subjectId: null,
    sourceAttemptId: null,
    chapterTag: 'General',
    title: 'Quên đổi dấu',
    problemMd: 'p',
    wrongApproachMd: null,
    correctSolutionMd: 'c',
    rootCause: 'concept_gap',
    mastered: true,
    createdAt: at.toISOString(),
  }

  it('insert: upsert kèm trạng thái mastered đã sửa lúc offline', async () => {
    const { client, calls } = fakeClient()
    await createSupabaseApplier(client, fakeInner().inner, async () => USER)(
      mutation({ entity: 'mistake_vault', op: 'insert', recordId: 'm1', payload: mistake }),
    )
    const [, row, opts] = calls[0]?.steps[0] ?? []
    expect(calls[0]?.table).toBe('mistake_vault')
    expect(row).toMatchObject({ id: 'm1', user_id: USER, title: 'Quên đổi dấu', root_cause: 'concept_gap', mastered: true, chapter_tag: 'General' })
    expect(opts).toEqual({ onConflict: 'id', ignoreDuplicates: true })
  })

  it('delete theo id; update chưa tồn tại trên server -> "gone" (không thử lại mãi)', async () => {
    const { client, calls } = fakeClient()
    const { inner, updateMistake } = fakeInner()
    updateMistake.mockRejectedValueOnce(new EntityNotFoundError('mistake', 'm9'))
    const apply = createSupabaseApplier(client, inner, async () => USER)

    await apply(mutation({ entity: 'mistake_vault', op: 'delete', recordId: 'm1', payload: {} }))
    expect(calls[0]).toEqual({ table: 'mistake_vault', steps: [['delete'], ['eq', 'id', 'm1']] })
    expect(await apply(mutation({ entity: 'mistake_vault', op: 'update', recordId: 'm9', payload: { mastered: true } }))).toEqual({ kind: 'gone' })
  })
})

describe('supabaseApplier — lỗi server', () => {
  it('server trả lỗi -> ném RemoteError để Sync Engine quyết định thử lại hay đánh dấu failed', async () => {
    const { client } = fakeClient({ data: null, error: { message: 'Failed to fetch' }, status: 0 })
    const apply = createSupabaseApplier(client, fakeInner().inner, async () => USER)
    await expect(apply(mutation({ entity: 'sm2_cards', op: 'delete', recordId: CARD_ID, payload: {} }))).rejects.toBeInstanceOf(RemoteError)
  })
})
