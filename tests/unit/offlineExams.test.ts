import { describe, expect, it, vi } from 'vitest'
import type { ExamRepository, IRepository } from '@/repositories/IRepository'
import { createCloudBundle } from '@/repositories/cloud'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createMutationStore } from '@/sync/mutationStore'
import { createOfflineExams } from '@/sync/offline/offlineExams'
import { createOfflineMistakes } from '@/sync/offline/offlineStudy'
import { createSupabaseApplier } from '@/sync/supabaseApplier'
import { SyncEngine } from '@/sync/syncEngine'
import type { Mistake } from '@/types/domain'
import type { ExamAttempt } from '@/types/exam'
import type { SupabaseClient } from '@supabase/supabase-js'

const attempt: ExamAttempt = {
  id: 'a1', bankId: 'bank', subjectId: 'math', mode: 'normal', scorePct: 0, correctCount: 0, totalQuestions: 1,
  durationSeconds: 10, tabSwitchWarnings: 0, completedAt: '2026-12-12T00:00:00Z',
  snapshot: {
    bankTitle: 'Ôn tập',
    questions: [{ id: 'q', questionType: 'short_answer', chapterTag: 'A', promptMd: '1+1?', explanationMd: null, difficulty: 1, options: [], correctAnswer: '2' }],
    results: [{ questionId: 'q', answer: '3', correct: false, seconds: 10, flagged: false }],
  },
}
const mistake: Mistake = {
  id: 'm1', subjectId: 'math', sourceAttemptId: attempt.id, title: 'Ôn tập', chapterTag: 'A', problemMd: '1+1?',
  wrongApproachMd: '3', correctSolutionMd: '2', rootCause: 'misread', mastered: false, createdAt: attempt.completedAt,
}
const offline = async (): Promise<never> => { throw new RemoteError('Mất mạng', 0, '') }
const remote: ExamRepository = {
  getAttempt: offline, listAttempts: offline, saveAttempt: offline, getBank: offline, listBanks: offline,
  createBank: offline, updateBank: offline, removeBank: offline,
}
const open = (name: string) => new SyncEngine({ store: createMutationStore(name), isOnline: () => false, apply: offline })

describe('Thi thử Cloud', () => {
  it('đổi tài khoản giữa lượt thi và câu sai, chỉ gửi tiếp khi chủ bài quay lại', async () => {
    const owner = crypto.randomUUID()
    let current = owner
    const writes: string[] = []
    const client = {
      auth: { getSession: async () => ({ data: { session: { user: { id: current } } } }) },
      from: (table: string) => ({
        upsert(row: { user_id: string }) {
          writes.push(`${table}:${row.user_id}`)
          if (table === 'exam_attempts') {
            current = crypto.randomUUID()
            return { select: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }
          }
          return { data: null, error: null }
        },
      }),
    } as unknown as SupabaseClient
    const snapshots: string[] = []
    const { engine } = createCloudBundle(client, owner, { onSnapshot: (s) => snapshots.push(s.state) }).sync
    await engine.enqueueSubmission(attempt, [mistake])
    await engine.flush()
    expect(writes).toEqual([`exam_attempts:${owner}`])
    expect(snapshots.at(-1)).toBe('paused')
    expect(await engine.pendingMutations()).toMatchObject([{ entity: 'mistake_vault', status: 'pending', retryCount: 0 }])
    current = owner
    await engine.flush()
    expect(writes).toEqual([`exam_attempts:${owner}`, `mistake_vault:${owner}`])
    expect(await engine.pendingMutations()).toEqual([])
  })

  it('hai tab nộp lại, mở lại ứng dụng và sửa lỗi sai khi chưa có cache', async () => {
    const name = crypto.randomUUID()
    const first = open(name)
    const second = open(name)
    await Promise.all([first.enqueueSubmission(attempt, [mistake]), second.enqueueSubmission(attempt, [mistake])])
    const queue = open(name)
    const exams = createOfflineExams(remote, queue)
    expect(await exams.getAttempt('a1')).toEqual(attempt)
    expect(await exams.listAttempts({ subjectId: 'math' })).toEqual([attempt])
    expect(await exams.listAttempts({ bankId: 'other' })).toEqual([])
    const mistakes = createOfflineMistakes({ list: offline, update: offline, create: offline, remove: offline }, queue)
    expect(await mistakes.list()).toEqual([mistake])
    await mistakes.update('m1', { mastered: true })
    expect(await queue.pendingMutations()).toMatchObject([
      { entity: 'exam_attempts', recordId: 'a1' }, { entity: 'mistake_vault', recordId: 'm1', payload: { mastered: true } },
    ])
    expect(await open(crypto.randomUUID()).pendingMutations()).toEqual([])
  })

  it('mất phản hồi sau khi lưu, gửi lại đúng ID và không đếm đôi trong lịch sử', async () => {
    const name = crypto.randomUUID()
    const queue = open(name)
    await queue.enqueueSubmission(attempt, [mistake])
    const server = new Map<string, ExamAttempt>()
    const saveAttempt = vi.fn(async (row: ExamAttempt, id: string) => {
      if (!server.has(id)) {
        server.set(id, row)
        return offline()
      }
      return row
    })
    const upsert = vi.fn(async () => ({ data: null, error: null }))
    const apply = createSupabaseApplier({ from: () => ({ upsert }) } as unknown as SupabaseClient,
      { exams: { saveAttempt } } as unknown as IRepository, async () => 'student')
    let time = Date.now()
    const engine = new SyncEngine({ store: createMutationStore(name), apply, isOnline: () => true, now: () => new Date(time), schedule: () => () => {} })
    await engine.flush()
    expect(upsert).not.toHaveBeenCalled()
    const exams = createOfflineExams({ ...remote, listAttempts: async () => [...server.values()] }, engine)
    expect(await exams.listAttempts()).toEqual([attempt])
    time += 3000
    await engine.flush()
    expect(saveAttempt.mock.calls.map(([, id]) => id)).toEqual(['a1', 'a1'])
    expect(upsert).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ source_attempt_id: 'a1', id: 'm1' }), expect.objectContaining({ ignoreDuplicates: true }))
    expect(await engine.pendingMutations()).toEqual([])
  })

  it('giữ thứ tự và giới hạn sau khi ghép lịch sử, không che lỗi server trả về', async () => {
    const queue = open(crypto.randomUUID())
    const exams = createOfflineExams({ ...remote, listAttempts: async () => [{ ...attempt, id: 'old', completedAt: '2026-11-01T00:00:00Z' }] }, queue)
    await exams.saveAttempt(attempt, attempt.id)
    expect(await exams.listAttempts({ limit: 1 })).toEqual([attempt])
    const denied = createOfflineExams({ ...remote, listAttempts: async () => { throw new RemoteError('Denied', 403, '') } }, queue)
    await expect(denied.listAttempts()).rejects.toThrow('Denied')
  })
})
