/**
 * Codeforces → Algo Tracker: hàm thuần (không gọi mạng) để dễ test.
 *
 * - `user.status` trả về MỌI lần nộp (mới nhất trước). Ta gom theo bài, xếp theo thời gian,
 *   đếm số lần sai TRƯỚC lần AC đầu tiên → bài AC sau ≥ 2 lần sai được đánh "cần ôn lại"
 *   (gợi ý giải lại bằng SM-2), đúng như Bài toán 5 trong blueprint.
 * - Throttle 30 phút (CODEFORCES_CACHE_TTL_SECONDS) ở client là lớp chặn đầu tiên; Edge Function
 *   có thêm cache phía server dùng chung cho mọi thiết bị.
 */
import { z } from 'zod'
import type { NewAlgoProblem } from '@/types/domain'
import { CODEFORCES_CACHE_TTL_SECONDS, CfStatusResponseSchema, type CfSubmission } from '../../../supabase/functions/_shared/codeforces.ts'

export * from '../../../supabase/functions/_shared/codeforces.ts'

export class CodeforcesError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CodeforcesError'
  }
}

/** Parse body JSON của `user.status`; ném CodeforcesError với thông điệp dễ hiểu. */
export function parseStatusResponse(body: unknown): CfSubmission[] {
  const parsed = CfStatusResponseSchema.safeParse(body)
  if (!parsed.success) throw new CodeforcesError('Phản hồi từ Codeforces không đúng định dạng')
  if (parsed.data.status === 'FAILED') {
    const msg = parsed.data.comment
    throw new CodeforcesError(/not found/i.test(msg) ? 'Không tìm thấy handle này trên Codeforces' : msg)
  }
  return parsed.data.result
}

/** Lỗi biên dịch / bị bỏ qua / đang chấm không tính là "nộp sai". */
const NOT_COUNTED = new Set(['COMPILATION_ERROR', 'SKIPPED', 'TESTING', 'SUBMITTED'])

const problemKey = (p: CfSubmission['problem']) =>
  p.contestId !== undefined ? `${p.contestId}${p.index}` : p.problemsetName ? `${p.problemsetName}-${p.index}` : null

export function problemUrl(p: CfSubmission['problem']): string | null {
  if (p.contestId === undefined) return null
  const section = p.contestId >= 100_000 ? 'gym' : 'contest'
  return `https://codeforces.com/${section}/${p.contestId}/problem/${p.index}`
}

/** Gom các lần nộp thành danh sách bài (mỗi bài một phần tử) sẵn sàng cho `upsertMany`. */
export function normalizeSubmissions(submissions: readonly CfSubmission[]): NewAlgoProblem[] {
  const groups = new Map<string, CfSubmission[]>()
  for (const s of submissions) {
    const key = problemKey(s.problem)
    if (!key || !s.verdict || NOT_COUNTED.has(s.verdict)) continue
    const list = groups.get(key)
    if (list) list.push(s)
    else groups.set(key, [s])
  }

  const problems: NewAlgoProblem[] = []
  for (const [key, subs] of groups) {
    subs.sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.id - b.id)
    const firstOk = subs.findIndex((s) => s.verdict === 'OK')
    const okSub = subs[firstOk] // undefined khi chưa AC
    const latestSub = subs[subs.length - 1]
    if (!latestSub) continue
    const latest = latestSub.problem
    const wrongAttempts = okSub ? firstOk : subs.length
    const solved = okSub !== undefined
    problems.push({
      platform: 'codeforces',
      externalId: `CF-${key}`.slice(0, 40),
      title: latest.name.slice(0, 200),
      url: problemUrl(latest),
      rating: latest.rating ?? null,
      tags: latest.tags.slice(0, 20),
      status: solved ? (wrongAttempts >= 2 ? 'needs_review' : 'solved') : 'attempted',
      wrongAttempts,
      solvedAt: okSub ? new Date(okSub.creationTimeSeconds * 1000).toISOString() : null,
    })
  }
  return problems
}

// --- Throttle & lưu trạng thái đồng bộ (localStorage, validate bằng Zod) ---

export const CodeforcesSyncStateSchema = z.object({
  handle: z.string(),
  lastSyncedAt: z.iso.datetime({ offset: true }).nullable(),
  added: z.number().int().nonnegative().default(0),
  updated: z.number().int().nonnegative().default(0),
})
export type CodeforcesSyncState = z.infer<typeof CodeforcesSyncStateSchema>

export const EMPTY_SYNC_STATE: CodeforcesSyncState = { handle: '', lastSyncedAt: null, added: 0, updated: 0 }

/** Giữ state cũ nếu localStorage bị sửa tay / hỏng thay vì làm vỡ trang. */
export function parseSyncState(raw: string | null): CodeforcesSyncState {
  if (!raw) return EMPTY_SYNC_STATE
  try {
    const parsed = CodeforcesSyncStateSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : EMPTY_SYNC_STATE
  } catch {
    return EMPTY_SYNC_STATE
  }
}

/** Mili-giây còn phải chờ trước khi được gọi lại (0 = gọi được ngay). Đổi handle thì không phải chờ. */
export function syncCooldownMs(state: CodeforcesSyncState, handle: string, now: Date, ttlSeconds = CODEFORCES_CACHE_TTL_SECONDS): number {
  if (!state.lastSyncedAt || state.handle.toLowerCase() !== handle.trim().toLowerCase()) return 0
  const elapsed = now.getTime() - new Date(state.lastSyncedAt).getTime()
  if (elapsed < 0) return 0 // đồng hồ máy bị chỉnh lùi — đừng khóa người dùng
  return Math.max(0, ttlSeconds * 1000 - elapsed)
}
