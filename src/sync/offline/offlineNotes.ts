/**
 * Ghi chú ở Cloud Mode, offline-first: tạo/sửa/xóa đi vào hàng đợi rồi trả kết quả ngay
 * (optimistic); đọc = dữ liệu server + các thay đổi chưa gửi chồng lên (read-your-writes).
 *
 * `stamps` giữ `updated_at` CỦA SERVER của mỗi ghi chú lần đọc gần nhất -> thành `baseUpdatedAt`
 * của mutation update, để Applier phát hiện ghi chú đã bị sửa ở thiết bị khác.
 */
import { extractWikiLinks } from '@/lib/wikiLinks'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { EntityNotFoundError, type NoteRepository } from '@/repositories/IRepository'
import { NewNoteSchema, NotePatchSchema, NoteSchema, type Note } from '@/types/domain'
import type { QueuedMutation } from '../lib/mutation'
import { mergeDefined, overlayPending } from '../lib/overlay'
import { z } from 'zod'
import { ReadCache, byTimeDesc, definedOnly, persistIn, type ReadStore, type SyncQueue } from './readCache'

export function noteFromInsert(payload: Record<string, unknown>, m: QueuedMutation): Note | null {
  const contentMd = typeof payload.contentMd === 'string' ? payload.contentMd : ''
  const parsed = NoteSchema.safeParse({ ...payload, wikiLinks: extractWikiLinks(contentMd), updatedAt: m.clientUpdatedAt })
  return parsed.success ? parsed.data : null
}

export function patchNote(row: Note, payload: Record<string, unknown>, m: Pick<QueuedMutation, 'clientUpdatedAt'>): Note {
  const p = NotePatchSchema.safeParse(payload)
  if (!p.success) return row
  const merged = mergeDefined(row, p.data)
  return {
    ...merged,
    wikiLinks: p.data.contentMd === undefined ? merged.wikiLinks : extractWikiLinks(p.data.contentMd),
    updatedAt: m.clientUpdatedAt,
  }
}

export function createOfflineNotes(
  inner: NoteRepository,
  queue: SyncQueue,
  stamps: Map<string, string>,
  now: () => Date = () => new Date(),
  store?: ReadStore,
): NoteRepository {
  const known = new Map<string, Note>()
  const lists = new ReadCache(persistIn(store, 'notes:list', z.array(NoteSchema)))
  const singles = new ReadCache(persistIn(store, 'notes:one', NoteSchema.nullable()))

  const fromServer = (notes: Note[]) => {
    for (const n of notes) stamps.set(n.id, n.updatedAt)
    return notes
  }
  const overlay = async (rows: Note[]) => {
    const merged = overlayPending(rows, await queue.pendingMutations(), 'notes', noteFromInsert, patchNote)
    for (const n of merged) known.set(n.id, n)
    return merged
  }

  async function getById(id: string): Promise<Note | null> {
    let row: Note | null
    try {
      row = await singles.read(id, async () => {
        const r = await inner.getById(id)
        if (r) fromServer([r])
        return r
      })
    } catch (error) {
      if (!isRetryableError(error)) throw error
      row = known.get(id) ?? null // mất mạng, chưa đọc riêng lần nào -> dùng bản trong danh sách đã tải
    }
    // overlay trên [] vẫn thêm được ghi chú vừa tạo lúc offline (chỉ hàng đợi có)
    return (await overlay(row ? [row] : [])).find((n) => n.id === id) ?? null
  }

  return {
    async list(filter) {
      const rows = await lists.read(JSON.stringify(filter ?? {}), async () => fromServer(await inner.list(filter)))
      const merged = await overlay(rows)
      const scoped = filter?.subjectId ? merged.filter((n) => n.subjectId === filter.subjectId) : merged
      return scoped.sort((a, b) => byTimeDesc(a.updatedAt, b.updatedAt))
    },

    getById,

    async create(input) {
      const data = NewNoteSchema.parse(input)
      const id = crypto.randomUUID()
      const note = NoteSchema.parse({ id, ...data, wikiLinks: extractWikiLinks(data.contentMd), updatedAt: now().toISOString() })
      await queue.enqueue({
        entity: 'notes',
        op: 'insert',
        recordId: id,
        payload: { id, subjectId: data.subjectId, title: data.title, contentMd: data.contentMd, tags: data.tags },
      })
      known.set(id, note)
      return note
    },

    async update(id, patch) {
      const changes = definedOnly(NotePatchSchema.parse(patch))
      const current = known.get(id) ?? (await getById(id))
      if (!current) throw new EntityNotFoundError('Note', id)
      const m = await queue.enqueue({ entity: 'notes', op: 'update', recordId: id, payload: changes, baseUpdatedAt: stamps.get(id) ?? null })
      const next = patchNote(current, changes, m)
      known.set(id, next)
      return next
    },

    async remove(id) {
      await queue.enqueue({ entity: 'notes', op: 'delete', recordId: id, payload: {} })
      known.delete(id)
    },
  }
}
