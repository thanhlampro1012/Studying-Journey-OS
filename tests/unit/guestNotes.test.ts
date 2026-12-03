import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import rawSeed from '@contracts/demo_seed_data.json'
import { StudyOSGuestDb } from '@/lib/dexieDb'
import { EntityNotFoundError } from '@/repositories/IRepository'
import { LocalGuestRepository } from '@/repositories/LocalGuestRepository'
import { parseDemoSeed } from '@/types/seed'

const dbs: Dexie[] = []
let counter = 0

function setup() {
  const db = new StudyOSGuestDb(`notes-test-${++counter}`)
  dbs.push(db)
  let t = Date.UTC(2027, 0, 1, 8)
  let n = 0
  const repo = new LocalGuestRepository({
    db,
    loadSeed: async () => parseDemoSeed(rawSeed),
    generateId: () => `note_new_${++n}`,
    now: () => new Date((t += 60_000)), // mỗi lần gọi tiến 1 phút
  })
  return { db, repo }
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

describe('Guest notes CRUD', () => {
  // Lỗi thật: Zod 4 .partial() vẫn điền default -> patch chỉ có title từng xóa sạch nội dung + tags
  it('patch chỉ đổi tiêu đề KHÔNG làm mất nội dung / tags', async () => {
    const { repo } = setup()
    const before = await repo.notes.getById('note_ospf')
    const after = await repo.notes.update('note_ospf', { title: 'OSPF (đã đổi tên)' })
    expect(after.title).toBe('OSPF (đã đổi tên)')
    expect(after.contentMd).toBe(before?.contentMd)
    expect(after.contentMd.length).toBeGreaterThan(20)
    expect(after.tags).toEqual(before?.tags)
  })

  it('tạo ghi chú: tự trích wiki-links, gán updatedAt, lên đầu danh sách', async () => {
    const { repo } = setup()
    const note = await repo.notes.create({
      subjectId: 'sub_net',
      title: 'VLSM nhanh',
      contentMd: 'Sắp xếp giảm dần, xem [[Định tuyến OSPF trong Mạng máy tính]]',
    })
    expect(note).toMatchObject({ id: 'note_new_1', wikiLinks: ['Định tuyến OSPF trong Mạng máy tính'], tags: [] })
    expect(note.updatedAt).toBe('2027-01-01T08:01:00.000Z')
    expect((await repo.notes.list({ subjectId: 'sub_net' }))[0]?.id).toBe('note_new_1')
  })

  it('sửa nội dung: wiki-links và updatedAt được tính lại', async () => {
    const { repo } = setup()
    const updated = await repo.notes.update('note_dijkstra', { contentMd: 'Giờ chỉ link [[Bellman-Ford]]' })
    expect(updated.wikiLinks).toEqual(['Bellman-Ford'])
    expect(updated.title).toBe('Dijkstra vs Bellman-Ford — Khi nào dùng thuật toán nào?')
    expect(updated.updatedAt > '2026-12-01').toBe(true)
  })

  it('validate input và báo lỗi khi sửa/không tìm thấy', async () => {
    const { repo } = setup()
    await expect(repo.notes.create({ subjectId: null, title: '   ' })).rejects.toThrow()
    await expect(repo.notes.update('khong_co', { title: 'x' })).rejects.toBeInstanceOf(EntityNotFoundError)
  })

  it('xóa ghi chú', async () => {
    const { repo } = setup()
    await repo.notes.remove('note_ospf')
    expect(await repo.notes.getById('note_ospf')).toBeNull()
  })
})

describe('Dexie migration v2 -> v3', () => {
  it('bổ sung updatedAt cho ghi chú cũ trên máy đã cài bản trước', async () => {
    const name = `migrate-test-${++counter}`
    // Giả lập máy người dùng đang ở schema v2 với 1 ghi chú chưa có updatedAt
    const legacy = new Dexie(name)
    legacy.version(2).stores({ notes: 'id, subjectId, title', focusSessions: 'id, startedAt, subjectId' })
    await legacy.table('notes').add({ id: 'old', subjectId: null, title: 'Cũ', contentMd: '', wikiLinks: [], tags: [] })
    legacy.close()

    const db = new StudyOSGuestDb(name)
    dbs.push(db)
    const note = await db.notes.get('old')
    expect(note?.updatedAt).toBe('2026-12-01T08:00:00.000Z')
    expect(db.verno).toBeGreaterThanOrEqual(3) // nâng thẳng lên bản mới nhất, các upgrade trung gian vẫn chạy
  })
})
