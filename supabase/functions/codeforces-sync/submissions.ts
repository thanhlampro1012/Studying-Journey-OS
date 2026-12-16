import { CODEFORCES_CACHE_TTL_SECONDS, CODEFORCES_SUBMISSION_LIMIT, CfStatusResponseSchema, type CfSubmission } from '../_shared/codeforces.ts'

type Result =
  | { cached: boolean; stale: boolean; syncedAt: string; submissions: CfSubmission[] }
  | { error: string; status: 400 | 503 }

/** Chỉ dùng mốc đã lưu thành công. Đọc cache hoặc gặp sự cố không gia hạn thêm 30 phút. */
export async function getSubmissions(handle: string, syncedAt: string | null, request: typeof fetch = fetch): Promise<Result> {
  const unavailable = (): Result => syncedAt
    ? { cached: true, stale: true, syncedAt, submissions: [] }
    : { error: 'Codeforces đang gặp sự cố, thử lại sau', status: 503 }
  if (syncedAt && Date.now() - Date.parse(syncedAt) < CODEFORCES_CACHE_TTL_SECONDS * 1000) {
    return { cached: true, stale: false, syncedAt, submissions: [] }
  }

  try {
    const url = `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${CODEFORCES_SUBMISSION_LIMIT}`
    const res = await request(url, { signal: AbortSignal.timeout(10_000) })
    // Quá tải có thể trả cùng JSON FAILED như khi nhập sai handle.
    if (res.status === 429 || res.status >= 500) return unavailable()
    const body = CfStatusResponseSchema.parse(await res.json())
    if (body.status === 'FAILED') {
      if (/call limit exceeded|too many requests|rate limit/i.test(body.comment)) return unavailable()
      return { error: body.comment, status: 400 }
    }
    if (!res.ok) return unavailable()
    return { cached: false, stale: false, syncedAt: new Date().toISOString(), submissions: body.result }
  } catch {
    return unavailable()
  }
}
