/**
 * Edge Function `google-drive` (Deno) — Bài toán 1 + 2 trong _BLUEPRINT/04.
 *
 * Một function, 5 hành động (body JSON `{ action, ... }`), đều yêu cầu JWT Supabase của người dùng:
 *  - `exchange` { code, redirectUri }: đổi authorization code lấy token. Refresh Token được MÃ HÓA
 *     AES-256-GCM rồi lưu vào `user_oauth_tokens`; KHÔNG BAO GIỜ trả về client. Sau đó đồng bộ lần đầu.
 *  - `token`: xin access_token mới (sống ~1 giờ) bằng refresh token đã lưu -> client giữ trong RAM.
 *  - `sync`: Delta Sync bằng `changes.list` + `startPageToken` đã lưu.
 *  - `status`: đã kết nối chưa.
 *  - `disconnect`: thu hồi quyền phía Google + xóa token.
 *
 * Quyền DB:
 *  - `user_oauth_tokens` KHÔNG có policy cho client (database/001) -> chỉ đọc/ghi được bằng service role,
 *     và service role chỉ tồn tại ở đây (secret tự có của Edge Function), không bao giờ ở app hay CI.
 *  - `drive_resources` ghi bằng client mang JWT người dùng -> RLS vẫn áp dụng.
 *
 * Secret cần đặt (supabase secrets set ...): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
 * TOKEN_ENCRYPTION_KEY (32 byte: hex 64 ký tự hoặc base64), ALLOWED_REDIRECT_URIS (danh sách cách nhau bởi dấu phẩy).
 * Deploy: supabase functions deploy google-drive
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'zod'
import {
  GoogleApiError,
  exchangeCode,
  getStartPageToken,
  listAllPdfs,
  listChangesSince,
  planDriveChanges,
  refreshAccessToken,
  revokeToken,
  toResourceRow,
  type DriveFile,
  type OAuthClient,
} from '../_shared/googleDrive.ts'
import { decryptToken, encryptToken, importTokenKey } from '../_shared/tokenCrypto.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const BodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('exchange'), code: z.string().min(1).max(2048), redirectUri: z.url() }),
  z.object({ action: z.literal('token') }),
  z.object({ action: z.literal('sync') }),
  z.object({ action: z.literal('status') }),
  z.object({ action: z.literal('disconnect') }),
])

const env = (name: string): string => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Thiếu secret ${name}`)
  return value
}

interface Ctx {
  userId: string
  userDb: SupabaseClient
  adminDb: SupabaseClient
  google: OAuthClient
  key: CryptoKey
}

const TOKENS = 'user_oauth_tokens'

async function loadRefreshToken(ctx: Ctx): Promise<{ refreshToken: string; startToken: string | null } | null> {
  const { data, error } = await ctx.adminDb
    .from(TOKENS)
    .select('refresh_token_encrypted, drive_start_page_token')
    .eq('user_id', ctx.userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  return { refreshToken: await decryptToken(data.refresh_token_encrypted, ctx.key), startToken: data.drive_start_page_token }
}

/** Ghi (upsert) + đánh dấu xóa trong drive_resources bằng client của NGƯỜI DÙNG (RLS áp dụng). */
async function applyToResources(ctx: Ctx, upserts: DriveFile[], removedIds: string[]) {
  for (let i = 0; i < upserts.length; i += 500) {
    const rows = upserts.slice(i, i + 500).map((f) => toResourceRow(ctx.userId, f))
    const { error } = await ctx.userDb.from('drive_resources').upsert(rows, { onConflict: 'user_id,drive_file_id' })
    if (error) throw error
  }
  for (let i = 0; i < removedIds.length; i += 500) {
    const { error } = await ctx.userDb
      .from('drive_resources')
      .update({ is_deleted: true })
      .in('drive_file_id', removedIds.slice(i, i + 500))
    if (error) throw error
  }
}

/** Lần đầu: lấy startPageToken TRƯỚC khi liệt kê, để thay đổi xảy ra trong lúc liệt kê không bị lọt. */
async function fullSync(ctx: Ctx, accessToken: string) {
  const startToken = await getStartPageToken(fetch, accessToken)
  const files = await listAllPdfs(fetch, accessToken)
  await applyToResources(ctx, files, [])
  return { startToken, added: files.length, removed: 0, mode: 'full' as const }
}

async function deltaSync(ctx: Ctx, accessToken: string, startToken: string) {
  const { changes, nextStartToken } = await listChangesSince(fetch, accessToken, startToken)
  const { upserts, removedIds } = planDriveChanges(changes)
  await applyToResources(ctx, upserts, removedIds)
  return { startToken: nextStartToken, added: upserts.length, removed: removedIds.length, mode: 'delta' as const }
}

async function saveStartToken(ctx: Ctx, startToken: string) {
  const { error } = await ctx.adminDb.from(TOKENS).update({ drive_start_page_token: startToken }).eq('user_id', ctx.userId)
  if (error) throw error
}

async function handle(body: z.infer<typeof BodySchema>, ctx: Ctx): Promise<Response> {
  switch (body.action) {
    case 'status': {
      const { count, error } = await ctx.adminDb.from(TOKENS).select('user_id', { count: 'exact', head: true }).eq('user_id', ctx.userId)
      if (error) throw error
      return json({ connected: (count ?? 0) > 0 })
    }
    case 'exchange': {
      const allowed = env('ALLOWED_REDIRECT_URIS').split(',').map((s) => s.trim())
      if (!allowed.includes(body.redirectUri)) return json({ error: 'redirect_uri không nằm trong danh sách cho phép' }, 400)
      const tokens = await exchangeCode(fetch, ctx.google, body.code, body.redirectUri)
      if (!tokens.refresh_token) return json({ error: 'Google không cấp refresh token. Hãy kết nối lại và bấm "Cho phép".' }, 400)
      const { error } = await ctx.adminDb.from(TOKENS).upsert({
        user_id: ctx.userId,
        provider: 'google_drive',
        refresh_token_encrypted: await encryptToken(tokens.refresh_token, ctx.key),
        scope: tokens.scope,
        drive_start_page_token: null,
      })
      if (error) throw error
      const sync = await fullSync(ctx, tokens.access_token)
      await saveStartToken(ctx, sync.startToken)
      // Chỉ access_token ngắn hạn đi về client
      return json({ accessToken: tokens.access_token, expiresIn: tokens.expires_in, sync: { mode: sync.mode, added: sync.added, removed: 0 } })
    }
    case 'token':
    case 'sync': {
      const stored = await loadRefreshToken(ctx)
      if (!stored) return json({ error: 'Chưa kết nối Google Drive', reconnect: true }, 409)
      const tokens = await refreshAccessToken(fetch, ctx.google, stored.refreshToken)
      if (body.action === 'token') return json({ accessToken: tokens.access_token, expiresIn: tokens.expires_in })
      const sync = stored.startToken ? await deltaSync(ctx, tokens.access_token, stored.startToken) : await fullSync(ctx, tokens.access_token)
      await saveStartToken(ctx, sync.startToken)
      return json({ sync: { mode: sync.mode, added: sync.added, removed: sync.removed } })
    }
    case 'disconnect': {
      const stored = await loadRefreshToken(ctx).catch(() => null)
      if (stored) await revokeToken(fetch, stored.refreshToken)
      const { error } = await ctx.adminDb.from(TOKENS).delete().eq('user_id', ctx.userId)
      if (error) throw error
      return json({ connected: false })
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Chỉ nhận POST' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'Thiếu JWT' }, 401)

  const parsed = BodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Yêu cầu không hợp lệ' }, 400)

  try {
    const url = env('SUPABASE_URL')
    const userDb = createClient(url, env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: authHeader } } })
    const { data, error } = await userDb.auth.getUser()
    if (error || !data.user) return json({ error: 'Phiên đăng nhập không hợp lệ' }, 401)

    const ctx: Ctx = {
      userId: data.user.id,
      userDb,
      adminDb: createClient(url, env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } }),
      google: { clientId: env('GOOGLE_CLIENT_ID'), clientSecret: env('GOOGLE_CLIENT_SECRET') },
      key: await importTokenKey(env('TOKEN_ENCRYPTION_KEY')),
    }
    return await handle(parsed.data, ctx)
  } catch (e) {
    if (e instanceof GoogleApiError) {
      // invalid_grant: người dùng đã thu hồi quyền trên tài khoản Google -> app hiện nút "Kết nối lại"
      const reconnect = e.code === 'invalid_grant'
      return json({ error: reconnect ? 'Quyền Google Drive đã hết hiệu lực, hãy kết nối lại' : e.message, reconnect }, reconnect ? 409 : 502)
    }
    console.error('google-drive', e instanceof Error ? e.message : e) // không log token / body
    return json({ error: 'Lỗi máy chủ' }, 500)
  }
})
