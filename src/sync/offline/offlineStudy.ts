/**
 * Phiên tập trung, thẻ ôn (tạo / chấm / xóa), lỗi sai (tạo / sửa / xóa) — các thao tác ghi xảy ra nhiều nhất
 * khi đang học, nên đi qua hàng đợi offline. Bản ghi mới có id do CLIENT sinh (UUID), nên gửi lại không trùng.
 */
import type { CardRepository, FocusSessionRepository, MistakeRepository } from '@/repositories/IRepository'
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { NewReviewCardSchema, ReviewCardSchema, ReviewResultSchema, freshCardState, type ReviewCard } from '@/types/cards'
import {
  FocusSessionSchema,
  MistakePatchSchema,
  MistakeSchema,
  NewFocusSessionSchema,
  NewMistakeSchema,
  type FocusSession,
  type Mistake,
} from '@/types/domain'
import { mergeDefined, overlayPending } from '../lib/overlay'
import { z } from 'zod'
import { ReadCache, byTimeDesc, definedOnly, persistIn, type ReadStore, type SyncQueue } from './readCache'

const sessionFromInsert = (payload: Record<string, unknown>) => {
  const parsed = FocusSessionSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}
const cardFromInsert = (payload: Record<string, unknown>) => {
  const parsed = ReviewCardSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}
const mistakeFromInsert = (payload: Record<string, unknown>) => {
  const parsed = MistakeSchema.safeParse(payload)
  return parsed.success ? parsed.data : null
}

export function createOfflineFocusSessions(inner: FocusSessionRepository, queue: SyncQueue, store?: ReadStore): FocusSessionRepository {
  const recent = new ReadCache(persistIn(store, 'sessions:recent', z.array(FocusSessionSchema)))
  const since = new ReadCache(persistIn(store, 'sessions:since', z.array(FocusSessionSchema)))
  const overlay = async (rows: FocusSession[]) =>
    overlayPending(rows, await queue.pendingMutations(), 'focus_sessions', sessionFromInsert, (r) => r)

  return {
    async create(input) {
      const data = NewFocusSessionSchema.parse(input)
      const session = FocusSessionSchema.parse({ ...data, id: data.id ?? crypto.randomUUID() })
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

export function createOfflineCards(inner: CardRepository, queue: SyncQueue, store?: ReadStore): CardRepository {
  const known = new Map<string, ReviewCard>()
  const lists = new ReadCache(persistIn(store, 'cards:list', z.array(ReviewCardSchema)))
  const due = new ReadCache(persistIn(store, 'cards:due', z.array(ReviewCardSchema)))
  const counts = new ReadCache(persistIn(store, 'cards:count', z.number().int().nonnegative()))
  const patch = (row: ReviewCard, payload: Record<string, unknown>) => {
    const r = ReviewResultSchema.safeParse(payload)
    return r.success ? { ...row, ...r.data } : row
  }
  const overlay = async (rows: ReviewCard[]) => {
    for (const c of rows) known.set(c.id, c)
    return overlayPending(rows, await queue.pendingMutations(), 'sm2_cards', cardFromInsert, patch)
  }

  return {
    async list(filter) {
      const rows = await overlay(await lists.read(JSON.stringify(filter ?? {}), () => inner.list(filter)))
      // Thẻ vừa tạo offline cũng phải qua đúng bộ lọc (môn / tài liệu nguồn)
      return rows.filter((c) => (!filter?.subjectId || c.subjectId === filter.subjectId) && (!filter?.sourceRefId || c.sourceRefId === filter.sourceRefId))
    },
    async listDue(query) {
      // Khóa KHÔNG chứa `at`: mất mạng thì dùng lần đọc gần nhất (kể cả trước khi tải lại trang), lọc lại theo `at` bên dưới
      const key = JSON.stringify({ subjectId: query.subjectId ?? null, limit: query.limit })
      const rows = await overlay(await due.read(key, () => inner.listDue(query)))
      const at = query.at.getTime()
      return rows
        .filter((c) => Date.parse(c.nextReviewAt) <= at && (!query.subjectId || c.subjectId === query.subjectId))
        .sort((a, b) => Date.parse(a.nextReviewAt) - Date.parse(b.nextReviewAt))
        .slice(0, query.limit)
    },
    async countDue(at) {
      const base = await counts.read('due', () => inner.countDue(at))
      const t = at.getTime()
      let delta = 0
      for (const m of await queue.pendingMutations()) {
        if (m.entity !== 'sm2_cards' || m.status !== 'pending') continue
        if (m.op === 'insert') {
          // Thẻ tạo offline (server chưa đếm) và đang đến hạn -> cộng thêm
          const c = cardFromInsert(m.payload)
          if (c && Date.parse(c.nextReviewAt) <= t) delta++
          continue
        }
        // Thẻ vừa chấm (chưa gửi) mà trước đó đến hạn -> không còn đến hạn nữa
        const card = known.get(m.recordId)
        const r = ReviewResultSchema.safeParse(m.payload)
        if (card && r.success && Date.parse(card.nextReviewAt) <= t && Date.parse(r.data.nextReviewAt) > t) delta--
      }
      return Math.max(0, base + delta)
    },
    async create(input) {
      const card = ReviewCardSchema.parse({ id: crypto.randomUUID(), ...NewReviewCardSchema.parse(input), ...freshCardState(new Date()) })
      await queue.enqueue({ entity: 'sm2_cards', op: 'insert', recordId: card.id, payload: { ...card } })
      known.set(card.id, card)
      return card
    },
    async saveReview(id, result) {
      const r = ReviewResultSchema.parse(result)
      const current = known.get(id)
      if (!current) return inner.saveReview(id, r) // chưa từng đọc thẻ này -> gửi thẳng
      await queue.enqueue({ entity: 'sm2_cards', op: 'update', recordId: id, payload: { ...r } })
      const next = { ...current, ...r }
      known.set(id, next)
      return next
    },
    async remove(id) {
      await queue.enqueue({ entity: 'sm2_cards', op: 'delete', recordId: id, payload: {} })
      known.delete(id)
    },
  }
}

export function createOfflineMistakes(inner: MistakeRepository, queue: SyncQueue, store?: ReadStore): MistakeRepository {
  const known = new Map<string, Mistake>()
  const lists = new ReadCache(persistIn(store, 'mistakes:list', z.array(MistakeSchema)))
  const patch = (row: Mistake, payload: Record<string, unknown>) => {
    const p = MistakePatchSchema.safeParse(payload)
    return p.success ? mergeDefined(row, p.data) : row
  }

  return {
    async list(filter) {
      const pending = await queue.pendingMutations()
      const rows = await lists.read(JSON.stringify(filter ?? {}), () => inner.list(filter)).catch((error: unknown) => {
        if (!isRetryableError(error) || !pending.some((m) => m.entity === 'mistake_vault' && m.op === 'insert' && m.status === 'pending')) throw error
        return []
      })
      const merged = overlayPending(rows, pending, 'mistake_vault', mistakeFromInsert, patch)
      for (const m of merged) known.set(m.id, m)
      return filter?.subjectId ? merged.filter((m) => m.subjectId === filter.subjectId) : merged
    },
    async create(input, id) {
      const mistake = MistakeSchema.parse({ id: id ?? crypto.randomUUID(), ...NewMistakeSchema.parse(input), mastered: false, createdAt: new Date().toISOString() })
      await queue.enqueue({ entity: 'mistake_vault', op: 'insert', recordId: mistake.id, payload: { ...mistake } })
      known.set(mistake.id, mistake)
      return mistake
    },
    async update(id, input) {
      const changes = definedOnly(MistakePatchSchema.parse(input))
      const current = known.get(id)
      if (!current) return inner.update(id, changes)
      await queue.enqueue({ entity: 'mistake_vault', op: 'update', recordId: id, payload: changes })
      const next = patch(current, changes)
      known.set(id, next)
      return next
    },
    async remove(id) {
      await queue.enqueue({ entity: 'mistake_vault', op: 'delete', recordId: id, payload: {} })
      known.delete(id)
    },
  }
}
