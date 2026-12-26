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
import { z } from 'zod'
import { CodeforcesHandleSchema } from '../_shared/codeforces.ts'
import { createCorsContext } from '../_shared/cors.ts'
import { getSubmissions } from './submissions.ts'

const BodySchema = z.object({ handle: CodeforcesHandleSchema })
const CheckpointSchema = z.object({ last_synced_at: z.iso.datetime({ offset: true }) })

Deno.serve(async (req) => {
  const { json, preflight, allowedRequest } = createCorsContext(req, Deno.env.get('ALLOWED_ORIGINS'))
  if (req.method === 'OPTIONS') return preflight()
  if (!allowedRequest) return json({ error: 'Origin không được phép' }, 403)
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

  const payload = BodySchema.safeParse(await req.json().catch(() => null))
  if (!payload.success) return json({ error: 'Handle Codeforces không hợp lệ' }, 400)
  const { handle } = payload.data

  const sourceKey = `codeforces:${handle.toLowerCase()}`
  const { data: checkpoint } = await supabase
    .from('sync_checkpoints')
    .select('last_synced_at')
    .eq('source_key', sourceKey)
    .maybeSingle()

  const last = CheckpointSchema.safeParse(checkpoint)
  const result = await getSubmissions(handle, last.success ? last.data.last_synced_at : null)
  if ('error' in result) return json({ error: result.error }, result.status)
  if (!result.cached) await supabase.from('profiles').update({ codeforces_handle: handle }).eq('id', userId)
  return json(result)
})
