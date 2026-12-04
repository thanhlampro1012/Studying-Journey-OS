import { describe, expect, it } from 'vitest'
import { RemoteError, isRetryableError, unwrap } from '@/repositories/supabase/unwrap'
import { BACKOFF_MAX_MS, backoffDelay, coalesce, newMutation, type QueuedMutation } from '@/sync/lib/mutation'
import { mergeDefined, overlayPending } from '@/sync/lib/overlay'

const T0 = new Date('2027-01-01T08:00:00Z')

function mut(op: QueuedMutation['op'], payload: Record<string, unknown> = {}, extra: Partial<QueuedMutation> = {}): QueuedMutation {
  return { ...newMutation({ entity: 'notes', op, recordId: 'n1', payload }, T0, `m-${op}-${Math.random()}`), ...extra }
}

describe('coalesce — gộp thay đổi của cùng bản ghi', () => {
  it('không có mutation chờ -> thêm mới', () => {
    expect(coalesce(undefined, mut('update')).kind).toBe('append')
  })

  it('insert + update -> vẫn là insert, trường đã gộp', () => {
    const r = coalesce(mut('insert', { title: 'A', contentMd: 'x' }, { seq: 3 }), mut('update', { title: 'B' }))
    expect(r).toMatchObject({ kind: 'replace', merged: { op: 'insert', seq: 3, payload: { title: 'B', contentMd: 'x' } } })
  })

  it('update + update -> giữ baseUpdatedAt của lần sửa ĐẦU (mốc trước khi sửa offline)', () => {
    const r = coalesce(mut('update', { title: 'A' }, { baseUpdatedAt: 'T1' }), mut('update', { contentMd: 'y' }, { baseUpdatedAt: 'T9' }))
    expect(r.kind === 'replace' && r.merged.baseUpdatedAt).toBe('T1')
    expect(r.kind === 'replace' && r.merged.payload).toEqual({ title: 'A', contentMd: 'y' })
  })

  it('insert + delete -> bỏ cả hai (server không cần biết)', () => {
    expect(coalesce(mut('insert'), mut('delete')).kind).toBe('drop-both')
  })

  it('update + delete -> chỉ còn delete, giữ vị trí cũ', () => {
    const r = coalesce(mut('update', {}, { seq: 7 }), mut('delete'))
    expect(r.kind === 'replace' && r.merged.op).toBe('delete')
    expect(r.kind === 'replace' && r.merged.seq).toBe(7)
  })

  it('không gộp vào mutation đã failed hay khác bản ghi', () => {
    expect(coalesce(mut('update', {}, { status: 'failed' }), mut('update')).kind).toBe('append')
    expect(coalesce(mut('update', {}, { recordId: 'khac' }), mut('update')).kind).toBe('append')
  })
})

describe('backoffDelay', () => {
  it('nhân đôi từ 2s và chặn trần 60s', () => {
    expect([0, 1, 2, 3].map((n) => backoffDelay(n))).toEqual([2000, 4000, 8000, 16000])
    expect(backoffDelay(20)).toBe(BACKOFF_MAX_MS)
  })
  it('jitter cộng thêm tối đa 20%', () => {
    expect(backoffDelay(0, 1)).toBe(2400)
  })
})

describe('overlayPending — read-your-writes', () => {
  interface Row extends Record<string, unknown> {
    id: string
    title: string
  }
  const rows: Row[] = [
    { id: 'a', title: 'A' },
    { id: 'b', title: 'B' },
  ]
  const toEntity = (p: Record<string, unknown>) => (typeof p.id === 'string' && typeof p.title === 'string' ? { id: p.id, title: p.title } : null)
  const patch = (r: Row, p: Record<string, unknown>) => mergeDefined(r, p)
  const m = (op: QueuedMutation['op'], recordId: string, payload: Record<string, unknown> = {}) =>
    ({ ...newMutation({ entity: 'notes', op, recordId, payload }, T0) }) as QueuedMutation

  it('thêm bản mới lên đầu, áp sửa, bỏ bản đã xóa', () => {
    const out = overlayPending(rows, [m('insert', 'c', { id: 'c', title: 'C' }), m('update', 'a', { title: 'A2' }), m('delete', 'b')], 'notes', toEntity, patch)
    expect(out).toEqual([
      { id: 'c', title: 'C' },
      { id: 'a', title: 'A2' },
    ])
  })

  it('bỏ qua mutation của loại khác hoặc đã failed', () => {
    const other = { ...m('delete', 'a'), entity: 'mistake_vault' as const }
    const failed = { ...m('delete', 'b'), status: 'failed' as const }
    expect(overlayPending(rows, [other, failed], 'notes', toEntity, patch)).toEqual(rows)
  })
})

describe('RemoteError / isRetryableError', () => {
  it('mất mạng, 408, 429, 5xx -> thử lại; 4xx khác -> không', () => {
    for (const s of [0, 408, 429, 500, 503]) expect(new RemoteError('x', s, '').retryable).toBe(true)
    for (const s of [400, 401, 403, 404, 409, 422]) expect(new RemoteError('x', s, '').retryable).toBe(false)
  })
  it('TypeError của fetch -> thử lại; lỗi thường -> không', () => {
    expect(isRetryableError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isRetryableError(new Error('lỗi logic'))).toBe(false)
  })
  it('unwrap giữ status của PostgREST', () => {
    expect(() => unwrap({ data: null, error: { message: 'RLS', code: '42501' }, status: 403 })).toThrow(RemoteError)
    let caught: unknown = null
    try {
      unwrap({ data: null, error: { message: 'down' }, status: 503 })
    } catch (e) {
      caught = e
    }
    expect(isRetryableError(caught)).toBe(true)
    expect(unwrap({ data: 5, error: null, status: 200 })).toBe(5)
  })
})
