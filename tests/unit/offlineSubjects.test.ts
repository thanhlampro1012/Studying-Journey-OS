import { describe, expect, it } from 'vitest'
import type { SubjectRepository } from '@/repositories/IRepository'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createMutationStore } from '@/sync/mutationStore'
import { createOfflineTasks } from '@/sync/offline/offlineTasks'
import { createOfflineSubjects } from '@/sync/offline/offlineSubjects'
import { SyncEngine } from '@/sync/syncEngine'
import type { QueuedMutation } from '@/sync/lib/mutation'
import type { Subject } from '@/types/domain'

let counter = 0
const MMT: Subject = {
  id: 's1',
  code: 'CS204',
  name: 'Mạng máy tính',
  colorHex: '#0EA5E9',
  examDate: '2027-01-08',
  targetChapters: 8,
  completedChapters: 2,
  xp: 0,
  isArchived: false,
  driveFolderId: 'folder-mmt',
}

function fakeServer() {
  const state = { down: false, subjects: [MMT], directUpdates: 0 }
  const guard = () => {
    if (state.down) throw new RemoteError('TypeError: Failed to fetch', 0, '')
  }
  const repo: SubjectRepository = {
    list: async () => (guard(), state.subjects.filter((s) => !s.isArchived)),
    archived: async () => (guard(), state.subjects.filter((s) => s.isArchived)),
    getById: async (id) => (guard(), state.subjects.find((s) => s.id === id) ?? null),
    create: async () => Promise.reject(new Error('không được gọi thẳng server')),
    update: async (id) => {
      guard()
      state.directUpdates++
      return state.subjects.find((s) => s.id === id) ?? MMT
    },
  }
  return { state, repo }
}

/** Engine không bao giờ gửi (offline) + ghi lại mọi mutation đã gửi khi bật mạng. */
function engine(online = false, sent: QueuedMutation[] = []) {
  return new SyncEngine({
    store: createMutationStore(`offline-subjects-${++counter}`),
    apply: async (m) => {
      sent.push(m)
      return { kind: 'applied' }
    },
    isOnline: () => online,
  })
}

describe('OfflineSubjects', () => {
  it('thêm môn lúc offline: có id UUID, hiện ngay trong danh sách và getById', async () => {
    const server = fakeServer()
    const subjects = createOfflineSubjects(server.repo, engine())
    await subjects.list()
    server.state.down = true

    const created = await subjects.create({ code: null, name: 'Vi tích phân 2', colorHex: '#F59E0B', examDate: null, targetChapters: 10 })
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(created).toMatchObject({ xp: 0, isArchived: false, completedChapters: 0 })

    const list = await subjects.list()
    expect(list.map((s) => s.name)).toEqual(['Mạng máy tính', 'Vi tích phân 2']) // có ngày thi trước, chưa có ngày thi sau
    expect(await subjects.getById(created.id)).toMatchObject({ name: 'Vi tích phân 2' })
  })

  it('+1 chương và lưu trữ lúc offline: áp ngay, chỉ gửi trường đã đổi, KHÔNG xóa folder Drive', async () => {
    const server = fakeServer()
    const sync = engine()
    const subjects = createOfflineSubjects(server.repo, sync)
    await subjects.list()
    server.state.down = true

    const next = await subjects.update('s1', { completedChapters: 3 })
    expect(next).toMatchObject({ completedChapters: 3, driveFolderId: 'folder-mmt' })
    expect((await subjects.list())[0]).toMatchObject({ completedChapters: 3 })

    const [pending] = await sync.pendingMutations()
    expect(pending).toMatchObject({ entity: 'subjects', op: 'update', payload: { completedChapters: 3 } })
    expect(pending?.payload).not.toHaveProperty('driveFolderId')

    await subjects.update('s1', { isArchived: true })
    expect(await subjects.list()).toEqual([]) // môn lưu trữ biến khỏi danh sách ngay
    expect(await sync.pendingMutations()).toHaveLength(1) // 2 lần sửa gộp thành 1
  })

  it('cất vở rồi lấy ra lúc offline: môn chuyển qua lại giữa bàn học và tủ sách ngay', async () => {
    const server = fakeServer()
    const subjects = createOfflineSubjects(server.repo, engine())
    server.state.subjects = [MMT, { ...MMT, id: 'cu', name: 'Triết học', isArchived: true }]
    await subjects.list()
    await subjects.archived()
    server.state.down = true

    await subjects.update('s1', { isArchived: true })
    await subjects.update('cu', { isArchived: false })
    expect((await subjects.archived()).map((s) => s.name)).toEqual(['Mạng máy tính'])
    expect((await subjects.list()).map((s) => s.name)).toEqual(['Triết học'])
  })

  it('môn chưa từng đọc -> sửa gửi thẳng server (không đoán được bản đầy đủ)', async () => {
    const server = fakeServer()
    const subjects = createOfflineSubjects(server.repo, engine())
    await subjects.update('s1', { name: 'MMT' })
    expect(server.state.directUpdates).toBe(1)
  })

  it('có mạng: insert môn được gửi TRƯỚC (FIFO) các bản ghi tạo sau trỏ tới nó', async () => {
    const server = fakeServer()
    const sent: QueuedMutation[] = []
    const sync = engine(true, sent)
    const subjects = createOfflineSubjects(server.repo, sync)
    const s = await subjects.create({ code: null, name: 'CP', colorHex: '#10B981', examDate: null, targetChapters: 10 })
    await sync.enqueue({ entity: 'notes', op: 'insert', recordId: 'n9', payload: { subjectId: s.id } })
    await sync.flush()
    expect(sent.map((m) => m.entity)).toEqual(['subjects', 'notes'])
  })
})

it('đầu việc tạo, sửa, hoàn thành và xóa khi offline dùng chung hàng đợi theo tài khoản', async () => {
  let down = false
  const sync = engine()
  const repo = createOfflineTasks({
    async list() {
      if (down) throw new TypeError('Failed to fetch')
      return []
    },
    async save() { throw new Error('Unexpected remote write') },
    async remove() { throw new Error('Unexpected remote write') },
  }, sync)
  await repo.list()
  down = true
  const task = { id: crypto.randomUUID(), subjectId: 's1', title: 'Nộp bài', dueDate: '2027-01-07', done: false }
  await repo.save(task, true)
  await repo.save({ ...task, done: true }, false)
  expect(await repo.list()).toEqual([{ ...task, done: true }])
  expect(await sync.pendingMutations()).toMatchObject([{ entity: 'study_tasks', op: 'insert', payload: { done: true } }])
  await repo.remove(task.id)
  expect(await repo.list()).toEqual([])
  expect(await sync.pendingMutations()).toEqual([])
})
