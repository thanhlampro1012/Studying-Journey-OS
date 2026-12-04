/**
 * Phiên tập trung, chấm thẻ ôn, đánh dấu lỗi sai — ba thao tác ghi xảy ra nhiều nhất khi đang học,
 * nên đi qua hàng đợi offline. Các thao tác hiếm (tạo/xóa thẻ, tạo lỗi sai) vẫn gọi thẳng server.
 */
import type { CardRepository, FocusSessionRepository, MistakeRepository } from '@/repositories/IRepository'
import { ReviewResultSchema, type ReviewCard } from '@/types/cards'
import { FocusSessionSchema, MistakePatchSchema, NewFocusSessionSchema, type FocusSession, type Mistake } from '@/types/domain'
import { mergeDefined, overlayPending } from '../lib/overlay'
import { ReadCache, byTimeDesc, definedOnly, type SyncQueue } from './readCache'

const sessionFromInsert = (payload: Record<string, unknown>) => {
  const parsed = FocusSessionSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}
const noInsert = () => null

export function createOfflineFocusSessions(inner: FocusSessionRepository, queue: SyncQueue): FocusSessionRepository {
  const recent = new ReadCache<FocusSession[]>()
  const since = new ReadCache<FocusSession[]>()
  const overlay = async (rows: FocusSession[]) =>
    overlayPending(rows, await queue.pendingMutations(), 'focus_sessions', sessionFromInsert, (r) => r)

  return {
    async create(input) {
      const session = FocusSessionSchema.parse({ id: crypto.randomUUID(), ...NewFocusSessionSchema.parse(input) })
      await queue.enqueue({ entity: 'focus_sessions', op: 'insert', recordId: session.id, payload: { ...session } })
      return session
    },
    async listRecent(limit) {
      const rows = await recent.read(String(limit), () => inner.listRecent(limit))
      return (await overlay(rows)).sort((a, b) => byTimeDesc(a.startedAt, b.startedAt)).slice(0, limit)
    },
    async listSince(sinceIso) {
      const rows = await since.read(sinceIso, () => inner.listSince(sinceIso))
      const from = Date.parse(sinceIso)
      return (await overlay(rows)).filter((s) => Date.parse(s.startedAt) >= from).sort((a, b) => byTimeDesc(b.startedAt, a.startedAt))
    },
  }
}

export function createOfflineCards(inner: CardRepository, queue: SyncQueue): CardRepository {
  const known = new Map<string, ReviewCard>()
  const lists = new ReadCache<ReviewCard[]>()
  const due = new ReadCache<ReviewCard[]>()
  const counts = new ReadCache<number>()
  const patch = (row: ReviewCard, payload: Record<string, unknown>) => {
    const r = ReviewResultSchema.safeParse(payload)
    return r.success ? { ...row, ...r.data } : row
  }
  const overlay = async (rows: ReviewCard[]) => {
    for (const c of rows) known.set(c.id, c)
    return overlayPending(rows, await queue.pendingMutations(), 'sm2_cards', noInsert, patch)
  }

  return {
    async list(filter) {
      return overlay(await lists.read(JSON.stringify(filter ?? {}), () => inner.list(filter)))
    },
    async listDue(query) {
      const key = JSON.stringify({ ...query, at: query.at.toISOString().slice(0, 16) })
      const rows = await overlay(await due.read(key, () => inner.listDue(query)))
      const at = query.at.getTime()
      return rows.filter((c) => Date.parse(c.nextReviewAt) <= at)
    },
    async countDue(at) {
      const base = await counts.read(at.toISOString().slice(0, 16), () => inner.countDue(at))
      // Thẻ vừa chấm (chưa gửi) mà trước đó đến hạn -> không còn đến hạn nữa
      const t = at.getTime()
      let reviewed = 0
      for (const m of await queue.pendingMutations()) {
        const card = m.entity === 'sm2_cards' && m.status === 'pending' ? known.get(m.recordId) : undefined
        const r = ReviewResultSchema.safeParse(m.payload)
        if (card && r.success && Date.parse(card.nextReviewAt) <= t && Date.parse(r.data.nextReviewAt) > t) reviewed++
      }
      return Math.max(0, base - reviewed)
    },
    create: (input) => inner.create(input),
    async saveReview(id, result) {
      const r = ReviewResultSchema.parse(result)
      const current = known.get(id)
      if (!current) return inner.saveReview(id, r) // chưa từng đọc thẻ này -> gửi thẳng
      await queue.enqueue({ entity: 'sm2_cards', op: 'update', recordId: id, payload: { ...r } })
      const next = { ...current, ...r }
      known.set(id, next)
      return next
    },
    remove: (id) => inner.remove(id),
  }
}

export function createOfflineMistakes(inner: MistakeRepository, queue: SyncQueue): MistakeRepository {
  const known = new Map<string, Mistake>()
  const lists = new ReadCache<Mistake[]>()
  const patch = (row: Mistake, payload: Record<string, unknown>) => {
    const p = MistakePatchSchema.safeParse(payload)
    return p.success ? mergeDefined(row, p.data) : row
  }

  return {
    async list(filter) {
      const rows = await lists.read(JSON.stringify(filter ?? {}), () => inner.list(filter))
      for (const m of rows) known.set(m.id, m)
      return overlayPending(rows, await queue.pendingMutations(), 'mistake_vault', noInsert, patch)
    },
    create: (input) => inner.create(input),
    async update(id, input) {
      const changes = definedOnly(MistakePatchSchema.parse(input))
      const current = known.get(id)
      if (!current) return inner.update(id, changes)
      await queue.enqueue({ entity: 'mistake_vault', op: 'update', recordId: id, payload: changes })
      const next = patch(current, changes)
      known.set(id, next)
      return next
    },
    remove: (id) => inner.remove(id),
  }
}
