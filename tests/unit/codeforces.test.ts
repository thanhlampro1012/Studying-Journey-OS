import { describe, expect, it } from 'vitest'
import {
  CODEFORCES_CACHE_TTL_SECONDS,
  CodeforcesError,
  CodeforcesHandleSchema,
  EMPTY_SYNC_STATE,
  normalizeSubmissions,
  parseStatusResponse,
  parseSyncState,
  problemUrl,
  syncCooldownMs,
  type CfSubmission,
} from '@/lib/algo/codeforces'
import { fetchSubmissionsDirect } from '@/features/algo/lib/codeforcesClient'
import { getSubmissions } from '../../supabase/functions/codeforces-sync/submissions.ts'

let nextId = 1
const sub = (contestId: number | undefined, index: string, verdict: string | undefined, t: number, extra: Partial<CfSubmission['problem']> = {}): CfSubmission => ({
  id: nextId++,
  creationTimeSeconds: t,
  verdict,
  problem: { contestId, index, name: `Bài ${contestId ?? ''}${index}`, tags: ['dp'], ...extra },
})

describe('parseStatusResponse', () => {
  it('OK -> danh sách lần nộp đã validate', () => {
    const list = parseStatusResponse({ status: 'OK', result: [sub(1, 'A', 'OK', 10)] })
    expect(list).toHaveLength(1)
  })

  it('FAILED: handle không tồn tại -> thông điệp tiếng Việt', () => {
    expect(() => parseStatusResponse({ status: 'FAILED', comment: 'handle: User with handle xyz not found' })).toThrow('Không tìm thấy handle')
  })

  it('phản hồi sai định dạng -> CodeforcesError', () => {
    expect(() => parseStatusResponse({ status: 'OK', result: [{ id: 'x' }] })).toThrow(CodeforcesError)
    expect(() => parseStatusResponse('<html>')).toThrow(CodeforcesError)
  })
})

describe('normalizeSubmissions', () => {
  it('WA, WA rồi AC -> "cần ôn lại", đếm 2 lần sai, ngày AC = lần AC ĐẦU', () => {
    // API trả mới nhất trước -> cố tình đảo thứ tự
    const [p] = normalizeSubmissions([sub(20, 'C', 'OK', 400), sub(20, 'C', 'OK', 300), sub(20, 'C', 'WRONG_ANSWER', 200), sub(20, 'C', 'TIME_LIMIT_EXCEEDED', 100)])
    expect(p).toMatchObject({
      platform: 'codeforces',
      externalId: 'CF-20C',
      url: 'https://codeforces.com/contest/20/problem/C',
      status: 'needs_review',
      wrongAttempts: 2,
      solvedAt: new Date(300_000).toISOString(),
    })
  })

  it('AC sau ≤ 1 lần sai -> "đã AC"; lỗi biên dịch không tính là sai', () => {
    const [p] = normalizeSubmissions([sub(1, 'A', 'COMPILATION_ERROR', 1), sub(1, 'A', 'COMPILATION_ERROR', 2), sub(1, 'A', 'WRONG_ANSWER', 3), sub(1, 'A', 'OK', 4)])
    expect(p).toMatchObject({ status: 'solved', wrongAttempts: 1 })
  })

  it('chưa AC -> "đang làm", không có ngày AC; bài đang chấm bị bỏ qua', () => {
    const list = normalizeSubmissions([sub(2, 'B', 'WRONG_ANSWER', 1), sub(3, 'A', 'TESTING', 2), sub(3, 'B', undefined, 3)])
    expect(list).toEqual([expect.objectContaining({ externalId: 'CF-2B', status: 'attempted', wrongAttempts: 1, solvedAt: null })])
  })

  it('lấy rating/tags từ lần nộp mới nhất; bài không có contestId dùng problemsetName', () => {
    const list = normalizeSubmissions([
      sub(5, 'D', 'OK', 1, { rating: 1600, tags: ['greedy'] }),
      sub(undefined, 'Z', 'OK', 2, { problemsetName: 'acmsguru' }),
    ])
    expect(list.find((p) => p.externalId === 'CF-5D')).toMatchObject({ rating: 1600, tags: ['greedy'] })
    expect(list.find((p) => p.externalId === 'CF-acmsguru-Z')).toMatchObject({ url: null, rating: null })
  })

  it('link gym cho contest id ≥ 100000', () => {
    expect(problemUrl({ contestId: 102_345, index: 'B', name: 'x', tags: [] })).toBe('https://codeforces.com/gym/102345/problem/B')
  })
})

describe('throttle', () => {
  const now = new Date('2027-01-01T10:00:00Z')
  const state = { handle: 'Tourist', lastSyncedAt: '2027-01-01T09:50:00Z', added: 1, updated: 0 }

  it('vừa đồng bộ 10 phút trước -> phải chờ 20 phút (không phân biệt hoa thường)', () => {
    expect(syncCooldownMs(state, ' tourist ', now)).toBe((CODEFORCES_CACHE_TTL_SECONDS - 600) * 1000)
  })

  it('đổi handle, chưa từng đồng bộ, hoặc đồng hồ bị chỉnh lùi -> gọi được ngay', () => {
    expect(syncCooldownMs(state, 'other', now)).toBe(0)
    expect(syncCooldownMs(EMPTY_SYNC_STATE, 'tourist', now)).toBe(0)
    expect(syncCooldownMs({ ...state, lastSyncedAt: '2027-01-01T11:00:00Z' }, 'tourist', now)).toBe(0)
    expect(syncCooldownMs(state, 'tourist', new Date('2027-01-01T10:21:00Z'))).toBe(0)
  })

  it('localStorage hỏng / bị sửa tay -> trạng thái rỗng thay vì vỡ trang', () => {
    expect(parseSyncState('{oops')).toEqual(EMPTY_SYNC_STATE)
    expect(parseSyncState(JSON.stringify({ handle: 1 }))).toEqual(EMPTY_SYNC_STATE)
    expect(parseSyncState(JSON.stringify(state))).toEqual(state)
  })

  it('validate handle', () => {
    expect(CodeforcesHandleSchema.safeParse(' tourist ').data).toBe('tourist')
    expect(CodeforcesHandleSchema.safeParse('a b').success).toBe(false)
    expect(CodeforcesHandleSchema.safeParse('ab').success).toBe(false)
  })
})

describe('codeforces-sync — lỗi tạm thời và cache phía server', () => {
  const old = '2020-01-01T00:00:00.000Z'

  it('còn hạn thì không gọi Codeforces', async () => {
    const current = new Date().toISOString()
    let calls = 0
    const result = await getSubmissions('student', current, async () => {
      calls++
      return Response.json({ status: 'OK', result: [] })
    })
    expect(calls).toBe(0)
    expect(result).toEqual({ cached: true, stale: false, syncedAt: current, submissions: [] })
  })

  it.each([[503, 'Maintenance'], [429, 'Busy'], [400, 'Call limit exceeded']] as const)(
    'HTTP %i kèm FAILED giữ mốc cũ, chưa có dữ liệu thì báo 503', async (status, comment) => {
      const request = async () => Response.json({ status: 'FAILED', comment }, { status })
      await expect(getSubmissions('student', old, request)).resolves.toEqual({ cached: true, stale: true, syncedAt: old, submissions: [] })
      await expect(getSubmissions('student', null, request)).resolves.toMatchObject({ status: 503 })
    },
  )

  it('handle không tồn tại vẫn trả lỗi dù đã có cache', async () => {
    const request = async () => Response.json({ status: 'FAILED', comment: 'User not found' }, { status: 400 })
    await expect(getSubmissions('student', old, request)).resolves.toEqual({ error: 'User not found', status: 400 })
  })

  it('dữ liệu thiếu problem không làm mất cache, thử lại chỉ trả các trường app cần', async () => {
    const bad = async () => Response.json({ status: 'OK', result: [{ id: 10 }] })
    await expect(getSubmissions('student', old, bad)).resolves.toMatchObject({ stale: true, syncedAt: old })
    const row = sub(20, 'C', 'OK', 123)
    const retry = async () => Response.json({ status: 'OK', result: [{ ...row, author: { members: [] } }] })
    const result = await getSubmissions('student', old, retry)
    expect(result).toEqual({ cached: false, stale: false, syncedAt: expect.any(String), submissions: [row] })
  })
})

describe('fetchSubmissionsDirect', () => {
  const fakeFetch = (impl: () => Promise<Response>) => (() => impl()) as unknown as typeof fetch

  it('đọc body JSON kể cả khi HTTP 400 (handle sai)', async () => {
    const f = fakeFetch(async () => new Response(JSON.stringify({ status: 'FAILED', comment: 'handle: User with handle x not found' }), { status: 400 }))
    await expect(fetchSubmissionsDirect('xyz', f)).rejects.toThrow('Không tìm thấy handle')
  })

  it('OK -> batch không cached', async () => {
    const f = fakeFetch(async () => new Response(JSON.stringify({ status: 'OK', result: [sub(1, 'A', 'OK', 1)] })))
    await expect(fetchSubmissionsDirect('abc', f)).resolves.toMatchObject({ cached: false, stale: false, submissions: [expect.anything()] })
  })

  it('mất mạng / bảo trì (body không phải JSON) -> lỗi dễ hiểu', async () => {
    await expect(fetchSubmissionsDirect('abc', fakeFetch(() => Promise.reject(new TypeError('Failed to fetch'))))).rejects.toThrow('Không kết nối được')
    await expect(fetchSubmissionsDirect('abc', fakeFetch(async () => new Response('<h1>Maintenance</h1>', { status: 503 })))).rejects.toThrow('HTTP 503')
  })
})
