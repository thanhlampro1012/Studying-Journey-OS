import { describe, expect, it } from 'vitest'
import type { CardRepository, MistakeRepository } from '@/repositories/IRepository'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createMutationStore } from '@/sync/mutationStore'
import { createOfflineCards, createOfflineMistakes } from '@/sync/offline/offlineStudy'
import { SyncEngine } from '@/sync/syncEngine'
import type { QueuedMutation } from '@/sync/lib/mutation'

let counter = 0
const forbidden = () => Promise.reject(new Error('không được gọi thẳng server'))

function engine(online = false, sent: QueuedMutation[] = []) {
  return new SyncEngine({
    store: createMutationStore(`offline-study-${++counter}`),
    apply: async (m) => {
      sent.push(m)
      return { kind: 'applied' }
    },
    isOnline: () => online,
  })
}

/** Server rỗng, có thể "rớt mạng"; mọi lệnh ghi thẳng đều bị cấm (phải đi qua hàng đợi). */
function fakeCards() {
  const state = { down: false }
  const guard = () => {
    if (state.down) throw new RemoteError('TypeError: Failed to fetch', 0, '')
  }
  const repo: CardRepository = {
    list: async () => (guard(), []),
    listDue: async () => (guard(), []),
    countDue: async () => (guard(), 0),
    create: forbidden,
    saveReview: forbidden,
    remove: forbidden,
  }
  return { state, repo }
}

function fakeMistakes() {
  const state = { down: false }
  const repo: MistakeRepository = {
    list: async () => {
      if (state.down) throw new RemoteError('TypeError: Failed to fetch', 0, '')
      return []
    },
    create: forbidden,
    update: forbidden,
    remove: forbidden,
  }
  return { state, repo }
}

describe('Offline cards — tạo / xóa thẻ ôn', () => {
  it('tạo thẻ lúc offline: id UUID, trạng thái SM-2 mới, hiện ngay trong list / listDue / countDue', async () => {
    const server = fakeCards()
    const cards = createOfflineCards(server.repo, engine())
    const now = new Date(Date.now() + 1000)
    await cards.list()
    await cards.list({ subjectId: 'other' })
    await cards.listDue({ at: now, limit: 20 })
    await cards.countDue(now)
    server.state.down = true

    const card = await cards.create({ subjectId: 's1', frontMd: 'TCP handshake?', backMd: 'SYN, SYN-ACK, ACK' })
    expect(card.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(card).toMatchObject({ repetitions: 0, intervalDays: 0, sourceType: 'flashcard' })

    expect((await cards.list()).map((c) => c.id)).toEqual([card.id])
    expect(await cards.list({ subjectId: 'other' })).toEqual([])
    expect((await cards.listDue({ at: now, limit: 20 })).map((c) => c.id)).toEqual([card.id])
    expect(await cards.countDue(now)).toBe(1)
  })

  it('chấm thẻ vừa tạo offline -> gộp vào insert; xóa -> bỏ cả hai, server không nhận gì', async () => {
    const sync = engine()
    const cards = createOfflineCards(fakeCards().repo, sync)
    const card = await cards.create({ subjectId: null, frontMd: 'Q', backMd: 'A' })
    const next = new Date(Date.now() + 86_400_000).toISOString()
    await cards.saveReview(card.id, { easeFactor: 2.6, intervalDays: 1, repetitions: 1, nextReviewAt: next, lastReviewedAt: new Date().toISOString() })

    const [pending] = await sync.pendingMutations()
    expect(pending).toMatchObject({ op: 'insert', payload: { repetitions: 1, nextReviewAt: next } })

    await cards.remove(card.id)
    expect(await sync.pendingMutations()).toEqual([])
  })

  it('xóa thẻ đã có trên server -> xếp mutation delete', async () => {
    const sync = engine()
    const cards = createOfflineCards(fakeCards().repo, sync)
    await cards.remove('c-server')
    expect(await sync.pendingMutations()).toMatchObject([{ entity: 'sm2_cards', op: 'delete', recordId: 'c-server' }])
  })
})

describe('Offline mistakes — tạo / xóa lỗi sai', () => {
  it('tạo lỗi sai lúc offline: hiện ngay, đúng bộ lọc môn, sửa được trước khi gửi', async () => {
    const server = fakeMistakes()
    const s = engine()
    const mistakes = createOfflineMistakes(server.repo, s)
    await mistakes.list()
    await mistakes.list({ subjectId: 's2' })
    server.state.down = true

    const m = await mistakes.create({ subjectId: 's1', title: 'Quên đổi dấu', problemMd: 'x', correctSolutionMd: 'y' })
    expect(m).toMatchObject({ mastered: false, chapterTag: 'General', rootCause: 'concept_gap' })
    expect((await mistakes.list()).map((x) => x.id)).toEqual([m.id])
    expect(await mistakes.list({ subjectId: 's2' })).toEqual([])

    await mistakes.update(m.id, { mastered: true })
    expect((await mistakes.list())[0]).toMatchObject({ mastered: true })
    expect(await s.pendingMutations()).toMatchObject([{ op: 'insert', payload: { mastered: true } }])
  })

  it('có mạng: insert rồi delete lỗi sai cũ được gửi theo thứ tự FIFO', async () => {
    const sent: QueuedMutation[] = []
    const s = engine(true, sent)
    const mistakes = createOfflineMistakes(fakeMistakes().repo, s)
    await mistakes.create({ subjectId: null, title: 'T', problemMd: 'p', correctSolutionMd: 'c' })
    await mistakes.remove('m-old')
    await s.flush()
    expect(sent.map((m) => `${m.entity}:${m.op}`)).toEqual(['mistake_vault:insert', 'mistake_vault:delete'])
  })
})
