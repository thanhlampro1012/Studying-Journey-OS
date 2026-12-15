/**
 * Edge Function `codeforces-sync` (Deno) — Bài toán 5 trong _BLUEPRINT/04.
 *
 * Vai trò: proxy có cache giữa app và Codeforces API (giới hạn ~1 request / 2 giây).
 *  1. Xác thực bằng JWT của chính người dùng -> mọi truy vấn DB vẫn chịu RLS (KHÔNG dùng service_role).
 *  2. Nếu `sync_checkpoints` (source_key = codeforces:<handle>) mới cập nhật < 30 phút -> trả `cached: true`,
 *     không gọi ra ngoài (dữ liệu đã được app upsert vào `algo_problems` ở lần trước, dùng chung mọi thiết bị).
 *  3. Quá TTL -> gọi `user.status`, trả các trường cần thiết kèm thời điểm lấy dữ liệu.
 *     Repository chỉ ghi checkpoint sau khi lưu bài thành công để lần thử lại không bị chặn.
 *  4. Codeforces lỗi/timeout -> trả `stale: true` (nếu từng đồng bộ) để app không bao giờ trắng trang.
 *
 * Deploy:  supabase functions deploy codeforces-sync
 * (SUPABASE_URL và SUPABASE_ANON_KEY được Supabase tự cung cấp cho mọi Edge Function.)
 */
import { createClient } from 'npm:@supabase/supabase-js@2'

const CODEFORCES_CACHE_TTL_SECONDS = 1800
const SUBMISSION_LIMIT = 2000
const HANDLE_REGEX = /^[A-Za-z0-9_.-]{3,24}$/

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

interface CfSubmission {
  id: number
  creationTimeSeconds: number
  verdict?: string
  problem: { contestId?: number; problemsetName?: string; index: string; name: string; rating?: number; tags?: string[] }
}

/** Chỉ giữ trường app cần -> payload nhỏ hơn nhiều so với phản hồi gốc. */
const slim = (s: CfSubmission) => ({
  id: s.id,
  creationTimeSeconds: s.creationTimeSeconds,
  verdict: s.verdict,
  problem: {
    contestId: s.problem.contestId,
    problemsetName: s.problem.problemsetName,
    index: s.problem.index,
    name: s.problem.name,
    rating: s.problem.rating,
    tags: s.problem.tags ?? [],
  },
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authorization = req.headers.get('Authorization')
  if (!authorization) return json({ error: 'Thiếu thông tin đăng nhập' }, 401)

  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) return json({ error: 'Phiên đăng nhập không hợp lệ' }, 401)
  const userId = userData.user.id

  const payload: unknown = await req.json().catch(() => null)
  const handle = typeof payload === 'object' && payload !== null && 'handle' in payload ? String(payload.handle).trim() : ''
  if (!HANDLE_REGEX.test(handle)) return json({ error: 'Handle Codeforces không hợp lệ' }, 400)

  const sourceKey = `codeforces:${handle.toLowerCase()}`
  const { data: checkpoint } = await supabase
    .from('sync_checkpoints')
    .select('last_synced_at')
    .eq('source_key', sourceKey)
    .maybeSingle()

  const lastSyncedAt = checkpoint?.last_synced_at ? new Date(checkpoint.last_synced_at as string) : null
  if (lastSyncedAt && Date.now() - lastSyncedAt.getTime() < CODEFORCES_CACHE_TTL_SECONDS * 1000) {
    return json({ cached: true, stale: false, syncedAt: lastSyncedAt.toISOString(), submissions: [] })
  }

  let submissions: CfSubmission[]
  try {
    const url = `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${SUBMISSION_LIMIT}`
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    const body = await res.json()
    if (body?.status === 'FAILED') return json({ error: String(body.comment ?? 'Codeforces từ chối yêu cầu') }, 400)
    if (body?.status !== 'OK' || !Array.isArray(body.result)) throw new Error(`HTTP ${res.status}`)
    submissions = body.result as CfSubmission[]
  } catch {
    // Codeforces bảo trì / quá tải: có mốc cũ thì trả stale, chưa có thì báo lỗi
    if (lastSyncedAt) return json({ cached: true, stale: true, syncedAt: lastSyncedAt.toISOString(), submissions: [] })
    return json({ error: 'Codeforces đang gặp sự cố, thử lại sau' }, 503)
  }

  const now = new Date().toISOString()
  await supabase.from('profiles').update({ codeforces_handle: handle }).eq('id', userId)

  return json({ cached: false, stale: false, syncedAt: now, submissions: submissions.map(slim) })
})
