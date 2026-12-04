import { describe, expect, it } from 'vitest'
import type { NoteRepository } from '@/repositories/IRepository'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createMutationStore } from '@/sync/mutationStore'
import { createOfflineNotes } from '@/sync/offline/offlineNotes'
import { createOfflineCards } from '@/sync/offline/offlineStudy'
import { SyncEngine } from '@/sync/syncEngine'
import type { CardRepository } from '@/repositories/IRepository'
import type { ReviewCard } from '@/types/cards'
import type { Note } from '@/types/domain'

let counter = 0
const SERVER_NOTE: Note = {
  id: 'n1',
  subjectId: null,
  title: 'Mạng máy tính',
  contentMd: 'TCP',
  wikiLinks: [],
  tags: [],
  updatedAt: '2027-01-01T08:00:00.000000+00:00',
}

/** Server giả: có thể "rút dây mạng". */
function fakeServer() {
  const state = { down: false, notes: [SERVER_NOTE] }
  const guard = () => {
    if (state.down) throw new RemoteError('TypeError: Failed to fetch', 0, '')
  }
  const notes: NoteRepository = {
    list: async () => (guard(), state.notes),
    getById: async (id) => (guard(), state.notes.find((n) => n.id === id) ?? null),
    create: async () => Promise.reject(new Error('không dùng')),
    update: async () => Promise.reject(new Error('không dùng')),
    remove: async () => Promise.reject(new Error('không dùng')),
  }
  return { state, notes }
}

function offlineEngine() {
  return new SyncEngine({ store: createMutationStore(`offline-notes-${++counter}`), apply: async () => ({ kind: 'applied' }), isOnline: () => false })
}

describe('OfflineNotes', () => {
  it('tạo/sửa/xóa lúc offline hiện ngay trong danh sách (read-your-writes)', async () => {
    const server = fakeServer()
    const engine = offlineEngine()
    const notes = createOfflineNotes(server.notes, engine, new Map())
    await notes.list()
    server.state.down = true

    const created = await notes.create({ subjectId: null, title: 'Ghi chú mới', contentMd: 'xem [[TCP]]' })
    expect(created.wikiLinks).toEqual(['TCP'])
    await notes.update('n1', { title: 'Mạng máy tính (sửa)' })

    const list = await notes.list() // server sập -> dùng bản đọc gần nhất + chồng thay đổi
    expect(list.map((n) => n.title).sort()).toEqual(['Ghi chú mới', 'Mạng máy tính (sửa)'])
    expect(await notes.getById(created.id)).toMatchObject({ title: 'Ghi chú mới' })

    await notes.remove(created.id)
    expect((await notes.list()).map((n) => n.id)).toEqual(['n1'])
    expect(await engine.pendingMutations()).toHaveLength(1) // tạo + xóa đã triệt tiêu
  })

  it('update mang theo updated_at CỦA SERVER làm mốc phát hiện xung đột', async () => {
    const server = fakeServer()
    const engine = offlineEngine()
    const notes = createOfflineNotes(server.notes, engine, new Map())
    await notes.list()
    await notes.update('n1', { contentMd: 'UDP' })
    const [m] = await engine.pendingMutations()
    expect(m).toMatchObject({ op: 'update', baseUpdatedAt: SERVER_NOTE.updatedAt, payload: { contentMd: 'UDP' } })
  })

  it('lỗi không phải mạng (vd. RLS) vẫn ném ra, không che bằng dữ liệu cũ', async () => {
    const server = fakeServer()
    const notes = createOfflineNotes(
      { ...server.notes, list: async () => Promise.reject(new RemoteError('permission denied', 403, '42501')) },
      offlineEngine(),
      new Map(),
    )
    await expect(notes.list()).rejects.toThrow('permission denied')
  })
})

describe('OfflineCards', () => {
  const card: ReviewCard = {
    id: 'c1',
    subjectId: null,
    sourceType: 'flashcard',
    sourceRefId: null,
    sourcePage: null,
    frontMd: 'Q',
    backMd: 'A',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: '2027-01-01T00:00:00.000Z',
    lastReviewedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
  }
  const inner: CardRepository = {
    list: async () => [card],
    countDue: async () => 1,
    listDue: async () => [card],
    create: async () => card,
    saveReview: async () => card,
    remove: async () => {},
  }

  it('chấm thẻ lúc offline: thẻ rời khỏi danh sách đến hạn và bộ đếm giảm ngay', async () => {
    const cards = createOfflineCards(inner, offlineEngine())
    const at = new Date('2027-01-02T00:00:00Z')
    expect(await cards.listDue({ at, limit: 20 })).toHaveLength(1)
    await cards.saveReview('c1', {
      easeFactor: 2.6,
      intervalDays: 1,
      repetitions: 1,
      nextReviewAt: '2027-01-03T00:00:00.000Z',
      lastReviewedAt: at.toISOString(),
    })
    expect(await cards.listDue({ at, limit: 20 })).toHaveLength(0)
    expect(await cards.countDue(at)).toBe(0)
  })
})
