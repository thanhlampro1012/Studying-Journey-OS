import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import type { IRepository } from '@/repositories/IRepository'
import { createSupabaseExams } from '@/repositories/supabase/supabaseExams'
import { createMutationStore } from '@/sync/mutationStore'
import { createOfflineExams } from '@/sync/offline/offlineExams'
import { createSupabaseApplier } from '@/sync/supabaseApplier'
import { SyncEngine } from '@/sync/syncEngine'
import type { NewExamBank } from '@/types/exam'

const sampleExamInput: NewExamBank = {
  subjectId: null,
  title: 'Đề ôn giữa kỳ Giải tích',
  description: 'Kiểm chứng idempotency khi mất phản hồi sau RPC',
  timeLimitMinutes: 30,
  sourceType: 'manual',
  questions: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      chapterTag: 'Chương 1',
      questionType: 'single_choice',
      promptMd: 'Đạo hàm của $x^2$ là gì?',
      options: ['x', '2x', 'x^2'],
      correctAnswer: 1,
      explanationMd: 'Áp dụng quy tắc lũy thừa.',
      difficulty: 2,
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      chapterTag: 'Chương 2',
      questionType: 'short_answer',
      promptMd: 'Tích phân từ 0 đến 1 của 1 dx bằng mấy?',
      options: [],
      correctAnswer: '1',
      explanationMd: null,
      difficulty: 1,
    },
  ],
}

interface ServerBankRow {
  id: string
  user_id: string
  subject_id: string | null
  title: string
  description: string | null
  time_limit_minutes: number
  source_type: string
  created_at: string
  exam_questions: Array<{
    id: string
    chapter_tag: string
    question_type: string
    prompt_md: string
    options_json: string[]
    correct_answer_json: unknown
    explanation_md: string | null
    difficulty: number
    source_doc_id: string | null
    source_page: number | null
    created_at: string
  }>
}

function createFakeExamBackend(opts: { dropCreateResponseOnce?: boolean; missing009?: boolean } = {}) {
  const rows = new Map<string, ServerBankRow>()
  let droppedOnce = false
  let rpcCalls = 0
  let upsertCalls = 0

  const toQuestionRows = (questions: NewExamBank['questions']) =>
    questions.map((q, idx) => ({
      id: q.id,
      chapter_tag: q.chapterTag,
      question_type: q.questionType,
      prompt_md: q.promptMd,
      options_json: q.options ?? [],
      correct_answer_json: q.correctAnswer,
      explanation_md: q.explanationMd,
      difficulty: q.difficulty,
      source_doc_id: q.sourceDocId ?? null,
      source_page: q.sourcePage ?? null,
      created_at: new Date(Date.UTC(2026, 11, 26, 6, 0, 0, idx)).toISOString(),
    }))

  const client = {
    async rpc(name: string, params: { p_id?: string; p_bank: NewExamBank & { id?: string } }) {
      rpcCalls++
      if (name === 'create_study_exam') {
        if (opts.missing009) {
          return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.create_study_exam' }, status: 404 }
        }
        const id = params.p_bank.id ?? crypto.randomUUID()
        // Khớp 011_idempotent_create_study_exam.sql: INSERT ... ON CONFLICT (id) DO NOTHING RETURNING id;
        // nếu bộ đề đã tồn tại của chính user thì giữ nguyên bản hiện có (không ghi đè ngầm).
        if (!rows.has(id)) {
          rows.set(id, {
            id,
            user_id: 'user-a',
            subject_id: params.p_bank.subjectId,
            title: params.p_bank.title,
            description: params.p_bank.description,
            time_limit_minutes: params.p_bank.timeLimitMinutes,
            source_type: params.p_bank.sourceType,
            created_at: '2026-12-26T06:00:00.000Z',
            exam_questions: toQuestionRows(params.p_bank.questions),
          })
        }
        // Server đã ghi xong nhưng client mất phản hồi (network timeout / drop)
        if (opts.dropCreateResponseOnce && !droppedOnce) {
          droppedOnce = true
          throw new TypeError('Failed to fetch')
        }
        return { data: structuredClone(rows.get(id)!), error: null, status: 200 }
      }
      if (name === 'update_study_exam') {
        const existing = rows.get(params.p_id ?? '')
        if (!existing) return { data: null, error: { code: 'P0001', message: 'Exam unavailable' }, status: 400 }
        existing.title = params.p_bank.title
        existing.description = params.p_bank.description
        existing.subject_id = params.p_bank.subjectId
        existing.time_limit_minutes = params.p_bank.timeLimitMinutes
        existing.exam_questions = toQuestionRows(params.p_bank.questions)
        return { data: null, error: null, status: 200 }
      }
      throw new Error(`Unexpected rpc: ${name}`)
    },
    from(table: string) {
      if (table !== 'exam_banks') throw new Error(`Unexpected table: ${table}`)
      return {
        select() {
          return {
            order() {
              return Promise.resolve({ data: [...rows.values()].map((r) => structuredClone(r)), error: null, status: 200 })
            },
            eq(_col: string, id: string) {
              return {
                maybeSingle() {
                  return Promise.resolve({ data: rows.has(id) ? structuredClone(rows.get(id)!) : null, error: null, status: 200 })
                },
              }
            },
          }
        },
        upsert(record: Record<string, unknown>, options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
          upsertCalls++
          const id = String(record.id)
          if (!rows.has(id) || !options?.ignoreDuplicates) {
            rows.set(id, {
              id,
              user_id: String(record.user_id),
              subject_id: (record.subject_id as string | null) ?? null,
              title: String(record.title),
              description: (record.description as string | null) ?? null,
              time_limit_minutes: Number(record.time_limit_minutes),
              source_type: String(record.source_type),
              created_at: rows.get(id)?.created_at ?? '2026-12-26T06:00:00.000Z',
              exam_questions: rows.get(id)?.exam_questions ?? [],
            })
          }
          return Promise.resolve({ data: null, error: null, status: 201 })
        },
        delete() {
          return {
            eq(_col: string, id: string) {
              rows.delete(id)
              return Promise.resolve({ data: null, error: null, status: 200 })
            },
          }
        },
      }
    },
  } as unknown as SupabaseClient

  return { client, rows, getStats: () => ({ rpcCalls, upsertCalls }) }
}

describe('createOfflineExams idempotency & error boundaries', () => {
  it('không tạo bộ đề trùng khi RPC đã ghi xong nhưng mất phản hồi rồi reconnect + replay 2 lần', async () => {
    const backend = createFakeExamBackend({ dropCreateResponseOnce: true })
    const innerExams = createSupabaseExams(backend.client, async () => 'user-a')
    const store = createMutationStore(`exam-idem-${crypto.randomUUID()}`)
    const net = { online: false }
    const applier = createSupabaseApplier(backend.client, { exams: innerExams } as unknown as IRepository, async () => 'user-a')
    const engine = new SyncEngine({
      store,
      apply: applier,
      isOnline: () => net.online,
      schedule: () => () => {},
    })
    const offlineExams = createOfflineExams(innerExams, engine)

    // 1. Client gửi createBank -> server ĐÃ ghi xong nhưng response bị rớt (TypeError)
    const createdLocal = await offlineExams.createBank(sampleExamInput)
    expect(backend.rows.size).toBe(1)
    expect([...backend.rows.keys()]).toEqual([createdLocal.id])

    // Queue giữ đúng 1 mutation với cùng stableId
    const pendingBefore = await engine.pendingMutations()
    expect(pendingBefore).toHaveLength(1)
    expect(pendingBefore[0]).toMatchObject({ entity: 'exam_banks', op: 'insert', recordId: createdLocal.id })

    // 2. Giả lập thiết bị khác đã sửa tiêu đề trên server trước khi máy này online lại -> replay không được ghi đè ngầm
    backend.rows.get(createdLocal.id)!.title = 'Đề ôn giữa kỳ Giải tích (đã sửa trên máy B)'

    // 3. Mạng hồi phục -> replay lần 1 qua RPC nguyên tử create_study_exam
    net.online = true
    await engine.flush()
    expect(await engine.pendingMutations()).toHaveLength(0)
    expect(backend.rows.size).toBe(1)

    // 4. Mô phỏng replay lần 2 cùng mutation (trường hợp mất ACK khi flush)
    await applier(pendingBefore[0]!)
    expect(backend.rows.size).toBe(1)

    // Bộ đề duy nhất còn nguyên đủ 2 câu hỏi và giữ nguyên bản mới hơn trên server
    const serverBanks = await innerExams.listBanks()
    expect(serverBanks).toHaveLength(1)
    expect(serverBanks[0]?.id).toBe(createdLocal.id)
    expect(serverBanks[0]?.title).toBe('Đề ôn giữa kỳ Giải tích (đã sửa trên máy B)')
    expect(serverBanks[0]?.questions).toHaveLength(2)
    expect(backend.getStats().rpcCalls).toBe(3)
    expect(backend.getStats().upsertCalls).toBe(0)
  })

  it('thiếu migration 009 (PGRST202) báo lỗi rõ ràng và không đẩy hàng đợi thử lại vô hạn', async () => {
    const backend = createFakeExamBackend({ missing009: true })
    const innerExams = createSupabaseExams(backend.client, async () => 'user-a')
    const store = createMutationStore(`exam-pgrst202-${crypto.randomUUID()}`)
    const engine = new SyncEngine({
      store,
      apply: async () => ({ kind: 'applied' }),
      isOnline: () => true,
      schedule: () => () => {},
    })
    const offlineExams = createOfflineExams(innerExams, engine)

    await expect(offlineExams.createBank(sampleExamInput)).rejects.toThrow(/009/)
    expect(await engine.pendingMutations()).toHaveLength(0)
    expect(backend.rows.size).toBe(0)
  })

  it('chuyển sang tài khoản khác không lộ đề nháp đang chờ trong hàng đợi của tài khoản trước', async () => {
    const backendA = createFakeExamBackend({ dropCreateResponseOnce: true })
    const innerA = createSupabaseExams(backendA.client, async () => 'user-a')
    const engineA = new SyncEngine({
      store: createMutationStore(`exam-acct-a-${crypto.randomUUID()}`),
      apply: async () => ({ kind: 'applied' }),
      isOnline: () => false,
      schedule: () => () => {},
    })
    const examsA = createOfflineExams(innerA, engineA)
    const draftA = await examsA.createBank(sampleExamInput)
    expect((await examsA.listBanks()).map((b) => b.id)).toContain(draftA.id)

    // Tài khoản B có backend & mutationStore tách biệt hoàn toàn
    const backendB = createFakeExamBackend()
    const innerB = createSupabaseExams(backendB.client, async () => 'user-b')
    const engineB = new SyncEngine({
      store: createMutationStore(`exam-acct-b-${crypto.randomUUID()}`),
      apply: async () => ({ kind: 'applied' }),
      isOnline: () => true,
      schedule: () => () => {},
    })
    const examsB = createOfflineExams(innerB, engineB)
    expect(await examsB.listBanks()).toEqual([])
    expect(await examsB.getBank(draftA.id)).toBeNull()
  })
})
