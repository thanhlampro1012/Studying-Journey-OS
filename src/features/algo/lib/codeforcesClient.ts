/**
 * Lấy danh sách lần nộp Codeforces theo chế độ dữ liệu.
 * - Guest: gọi thẳng API công khai của Codeforces từ trình duyệt (API cho phép CORS).
 * - Cloud: qua Edge Function `codeforces-sync` (cache 30 phút phía server, dùng chung mọi thiết bị,
 *   trả `stale: true` khi Codeforces bảo trì). Nếu function chưa deploy -> rơi về gọi thẳng.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { DataMode } from '@/repositories'
import { CODEFORCES_SUBMISSION_LIMIT, CfSubmissionSchema, CodeforcesError, parseStatusResponse, type CfSubmission } from '@/lib/algo/codeforces'

const REQUEST_TIMEOUT_MS = 15_000

export interface SubmissionBatch {
  submissions: CfSubmission[]
  /** Mốc gốc do Edge Function trả về, kể cả khi đọc cache. */
  syncedAt?: string
  /** true = server vừa đồng bộ trong 30 phút qua, dữ liệu đã nằm trong DB — không cần upsert lại. */
  cached: boolean
  /** true = Codeforces đang lỗi, server trả về trạng thái cũ. */
  stale: boolean
}

export async function fetchSubmissionsDirect(handle: string, fetchImpl: typeof fetch = fetch): Promise<SubmissionBatch> {
  const url = `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${CODEFORCES_SUBMISSION_LIMIT}`
  let response: Response
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  } catch {
    throw new CodeforcesError('Không kết nối được Codeforces (mất mạng hoặc quá thời gian chờ)')
  }
  // Codeforces trả JSON {status:'FAILED'} kèm HTTP 400 khi handle sai -> vẫn đọc body
  const body: unknown = await response.json().catch(() => null)
  if (body === null) throw new CodeforcesError(`Codeforces đang gặp sự cố (HTTP ${response.status})`)
  return { submissions: parseStatusResponse(body), cached: false, stale: false }
}

const EdgeResponseSchema = z.object({
  cached: z.boolean(),
  stale: z.boolean(),
  syncedAt: z.iso.datetime({ offset: true }),
  submissions: z.array(CfSubmissionSchema),
})

export async function fetchSubmissionsViaEdge(client: SupabaseClient, handle: string): Promise<SubmissionBatch> {
  const { data, error } = await client.functions.invoke<unknown>('codeforces-sync', { body: { handle } })
  if (error) {
    const context: unknown = error instanceof Error && 'context' in error ? error.context : null
    if (context instanceof Response) {
      if (context.status === 503 || context.status === 429) throw new CodeforcesError('Codeforces đang gặp sự cố, thử lại sau')
      if (context.status === 400) {
        const body = z.object({ error: z.string() }).safeParse(await context.json().catch(() => null))
        if (body.success && /not found/i.test(body.data.error)) throw new CodeforcesError('Không tìm thấy handle này trên Codeforces')
        throw new CodeforcesError('Codeforces từ chối yêu cầu. Kiểm tra lại handle và thử lại.')
      }
    }
    throw error
  }
  const parsed = EdgeResponseSchema.safeParse(data)
  if (!parsed.success) throw new CodeforcesError('Phản hồi từ máy chủ đồng bộ không đúng định dạng')
  return parsed.data
}

/** Lỗi do function chưa deploy / không gọi được (khác với lỗi nghiệp vụ như sai handle). */
function isUnavailable(e: unknown): boolean {
  if (!(e instanceof Error)) return false
  if (e.name === 'FunctionsFetchError' || e.name === 'FunctionsRelayError') return true
  // Function chưa deploy -> gateway trả 404
  const context: unknown = 'context' in e ? e.context : null
  return e.name === 'FunctionsHttpError' && context instanceof Response && context.status === 404
}

export async function loadSubmissions(mode: DataMode, handle: string, client: SupabaseClient | null): Promise<SubmissionBatch> {
  if (mode === 'cloud' && client) {
    try {
      return await fetchSubmissionsViaEdge(client, handle)
    } catch (e) {
      if (!isUnavailable(e)) throw e instanceof Error ? e : new CodeforcesError('Đồng bộ thất bại')
    }
  }
  return fetchSubmissionsDirect(handle)
}
