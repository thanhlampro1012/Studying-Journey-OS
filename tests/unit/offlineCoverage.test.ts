import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AlgoProblemRepository, ExamRepository, IRepository, TimetableRepository } from '@/repositories/IRepository'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createMutationStore } from '@/sync/mutationStore'
import { createOfflineAlgo } from '@/sync/offline/offlineAlgo'
import { createOfflineExams } from '@/sync/offline/offlineExams'
import { createOfflineTimetable } from '@/sync/offline/offlineTimetable'
import { createReadStore } from '@/sync/readStore'
import { createSupabaseApplier } from '@/sync/supabaseApplier'
import { SyncEngine } from '@/sync/syncEngine'
import type { AlgoProblem, TimetableSlot } from '@/types/domain'
import type { ExamBank } from '@/types/exam'

const offlineError = async (): Promise<never> => {
  throw new RemoteError('Mất mạng', 0, '')
}

const makeQueue = () =>
  new SyncEngine({ store: createMutationStore(`test-off-${crypto.randomUUID()}`), isOnline: () => false, apply: offlineError })

const sampleAlgo: AlgoProblem = {
  id: 'a_remote',
  platform: 'codeforces',
  externalId: 'CF-20C',
  title: 'Dijkstra?',
  url: 'https://codeforces.com/contest/20/problem/C',
  rating: 1900,
  status: 'attempted',
  tags: ['graphs'],
  timeComplexity: null,
  spaceComplexity: null,
  snippetCode: null,
  notesMd: null,
  wrongAttempts: 1,
  solvedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
}

const sampleBank: ExamBank = {
  id: '11111111-1111-4111-8111-111111111111',
  subjectId: 'sub_1',
  title: 'Đề mạng máy tính',
  description: null,
  timeLimitMinutes: 30,
  sourceType: 'manual',
  createdAt: '2026-12-01T10:00:00.000Z',
  questions: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      chapterTag: 'TCP',
      questionType: 'short_answer',
      promptMd: 'Cổng HTTPS?',
      options: [],
      correctAnswer: '443',
      explanationMd: null,
      difficulty: 1,
    },
  ],
}

describe('OfflineRepository — algoProblems với Dexie read cache + mutation queue', () => {
  it('đọc từ Dexie cache khi mất mạng, thêm/sửa/xóa và upsertMany đều xếp hàng offline', async () => {
    const queue = makeQueue()
    const readStore = createReadStore(`algo-${crypto.randomUUID()}`)
    let online = true
    const remote: AlgoProblemRepository = {
      list: async () => (online ? [sampleAlgo] : offlineError()),
      create: offlineError,
      update: offlineError,
      remove: offlineError,
      upsertMany: offlineError,
    }
    const repo = createOfflineAlgo(remote, queue, readStore)

    // Online lần đầu -> lưu Dexie ReadStore
    expect(await repo.list()).toEqual([sampleAlgo])

    // Mất mạng -> vẫn đọc được từ cache + thêm bài mới + sửa bài cũ
    online = false
    const created = await repo.create({ title: 'Segment Tree', platform: 'custom', tags: ['ds'] })
    await repo.update(sampleAlgo.id, { status: 'solved' })
    const upsertRes = await repo.upsertMany([
      { platform: 'codeforces', externalId: 'CF-20C', title: 'Dijkstra?', status: 'solved', wrongAttempts: 2 },
      { platform: 'codeforces', externalId: 'CF-1899C', title: 'Yarik and Array', status: 'todo' },
    ])
    expect(upsertRes).toEqual({ added: 1, updated: 1 })

    const listOffline = await repo.list()
    expect(listOffline.find((p) => p.id === created.id)?.title).toBe('Segment Tree')
    expect(listOffline.find((p) => p.id === sampleAlgo.id)?.status).toBe('solved')
    expect(listOffline.some((p) => p.externalId === 'CF-1899C')).toBe(true)

    await repo.remove(created.id)
    expect((await repo.list()).some((p) => p.id === created.id)).toBe(false)
    // insert + delete cùng bản ghi được coalesce bỏ cả hai
    expect((await queue.pendingMutations()).some((m) => m.recordId === created.id)).toBe(false)
  })
})

describe('OfflineRepository — examBanks với Dexie read cache + mutation queue + supabaseApplier', () => {
  it('tạo, sửa, xóa bộ đề khi mất mạng và đẩy lên server giữ đúng client UUID', async () => {
    const queue = makeQueue()
    const readStore = createReadStore(`exam-${crypto.randomUUID()}`)
    let online = true
    const remote: ExamRepository = {
      listBanks: async () => (online ? [sampleBank] : offlineError()),
      getBank: async (id) => (online ? (id === sampleBank.id ? sampleBank : null) : offlineError()),
      createBank: offlineError,
      updateBank: offlineError,
      removeBank: offlineError,
      saveAttempt: offlineError,
      getAttempt: offlineError,
      listAttempts: offlineError,
    }
    const exams = createOfflineExams(remote, queue, readStore)

    expect(await exams.listBanks()).toEqual([sampleBank])

    online = false
    const created = await exams.createBank({
      subjectId: 'sub_1',
      title: 'Đề tạo khi mất mạng',
      description: null,
      timeLimitMinutes: 20,
      sourceType: 'manual',
      questions: sampleBank.questions,
    })
    expect((await exams.getBank(created.id))?.title).toBe('Đề tạo khi mất mạng')

    await exams.updateBank(created.id, {
      subjectId: 'sub_1',
      title: 'Đề đã sửa offline',
      description: 'Có cập nhật',
      timeLimitMinutes: 25,
      sourceType: 'manual',
      questions: sampleBank.questions,
    })
    expect((await exams.getBank(created.id))?.title).toBe('Đề đã sửa offline')

    await exams.removeBank(sampleBank.id)
    expect(await exams.getBank(sampleBank.id)).toBeNull()
    expect((await exams.listBanks()).map((b) => b.id)).toEqual([created.id])

    // Kiểm tra supabaseApplier đẩy exam_banks giữ nguyên ID client khi flush
    const upserted: unknown[] = []
    const client = {
      from: () => ({
        upsert: async (row: unknown) => {
          upserted.push(row)
          return { data: null, error: null }
        },
      }),
    } as unknown as SupabaseClient
    const updateBank = vi.fn(async () => created)
    const removeBank = vi.fn(async () => undefined)
    const apply = createSupabaseApplier(
      client,
      { exams: { updateBank, removeBank } } as unknown as IRepository,
      async () => 'user-1',
    )
    for (const m of await queue.pendingMutations()) {
      expect(await apply(m)).toEqual({ kind: 'applied' })
    }
    expect(upserted).toEqual([expect.objectContaining({ id: created.id, title: 'Đề đã sửa offline', user_id: 'user-1' })])
    expect(updateBank).toHaveBeenCalledWith(created.id, expect.objectContaining({ title: 'Đề đã sửa offline' }))
    expect(removeBank).toHaveBeenCalledWith(sampleBank.id)
  })
})

describe('OfflineRepository — timetableSlots với Dexie read cache + mutation queue', () => {
  it('lưu, đọc và xóa thời khóa biểu khi ngoại tuyến từ Dexie ReadStore cache', async () => {
    const queue = makeQueue()
    const readStore = createReadStore(`tt-${crypto.randomUUID()}`)
    const slot: TimetableSlot = {
      id: '33333333-3333-4333-8333-333333333333',
      subjectId: null,
      title: 'Giải tích 2',
      dayOfWeek: 2,
      startTime: '08:00',
      endTime: '10:00',
      room: 'C2-101',
      note: null,
    }
    let online = true
    const remote: TimetableRepository = {
      list: async () => (online ? [] : offlineError()),
      save: offlineError,
      saveMany: offlineError,
      remove: offlineError,
    }
    const tt = createOfflineTimetable(remote, queue, readStore)
    expect(await tt.list()).toEqual([])

    online = false
    await tt.save(slot, true)
    expect(await tt.list()).toEqual([slot])
    await tt.remove(slot.id)
    expect(await tt.list()).toEqual([])
  })
})
