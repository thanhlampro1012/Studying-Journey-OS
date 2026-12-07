/**
 * Edge Function `google-drive` (Deno) — Bài toán 1 + 2 trong _BLUEPRINT/04.
 *
 * Một function, 5 hành động (body JSON `{ action, ... }`), đều yêu cầu JWT Supabase của người dùng:
 *  - `exchange` { code, redirectUri }: đổi authorization code lấy token. Refresh Token được MÃ HÓA
 *     AES-256-GCM rồi lưu vào `user_oauth_tokens`; KHÔNG BAO GIỜ trả về client. Sau đó đồng bộ lần đầu.
 *  - `token`: xin access_token mới (sống ~1 giờ) bằng refresh token đã lưu -> client giữ trong RAM.
 *  - `sync` { full? }: Delta Sync bằng `changes.list` + `startPageToken` đã lưu. `full: true` = quét lại
 *     toàn bộ (client gửi khi người dùng đổi folder Drive của môn, để gắn lại môn cho file cũ).
 *     Mỗi PDF được gắn `subject_id` của môn có folder chứa nó (đi ngược cây folder, xem resolveSubjectId).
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
  listAllDocuments,
  listChangesSince,
  listFolderParents,
  planDriveChanges,
  refreshAccessToken,
  resolveSubjectId,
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
  z.object({ action: z.literal('exchange'), code: z.string().min(1).max(2048), redirectUri: z.url(), deferSync: z.boolean().optional() }),
  z.object({ action: z.literal('token') }),
  z.object({ action: z.literal('sync'), full: z.boolean().optional() }),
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

/**
 * Hàm gắn môn cho file. Đọc `subjects` bằng client NGƯỜI DÙNG (RLS: chỉ thấy môn của mình), rồi chỉ
 * tải cây folder khi thật sự có môn gắn folder và có file cần xét -> không tốn request thừa.
 */
async function subjectResolver(ctx: Ctx, accessToken: string, files: DriveFile[]): Promise<(file: DriveFile) => string | null> {
  if (files.length === 0) return () => null
  const { data, error } = await ctx.userDb.from('subjects').select('id, drive_folder_id').eq('is_archived', false).not('drive_folder_id', 'is', null)
  if (error) throw error
  const subjectByFolder = new Map<string, string>()
  for (const s of z.array(z.object({ id: z.string(), drive_folder_id: z.string() })).parse(data)) {
    if (s.drive_folder_id) subjectByFolder.set(s.drive_folder_id, s.id)
  }
  if (subjectByFolder.size === 0) return () => null
  const folderParents = await listFolderParents(fetch, accessToken)
  return (file) => resolveSubjectId(file.parents, folderParents, subjectByFolder)
}

/** Ghi (upsert) + đánh dấu xóa trong drive_resources bằng client của NGƯỜI DÙNG (RLS áp dụng). Trả số file gắn được môn. */
async function applyToResources(ctx: Ctx, accessToken: string, upserts: DriveFile[], removedIds: string[]): Promise<number> {
  const subjectOf = await subjectResolver(ctx, accessToken, upserts)
  let linked = 0
  for (let i = 0; i < upserts.length; i += 500) {
    const rows = upserts.slice(i, i + 500).map((f) => toResourceRow(ctx.userId, f, subjectOf(f)))
    linked += rows.filter((r) => r.subject_id !== null).length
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
  return linked
}

/** Lần đầu: lấy startPageToken TRƯỚC khi liệt kê, để thay đổi xảy ra trong lúc liệt kê không bị lọt. */
async function fullSync(ctx: Ctx, accessToken: string) {
  const startToken = await getStartPageToken(fetch, accessToken)
  const files = await listAllDocuments(fetch, accessToken)
  // Quét lại khi đã có dữ liệu: file đã mất trên Drive (bị xóa từ sau lần sync trước) không còn
  // changes.list nào báo nữa vì mốc bị đặt lại -> tự so danh sách để đánh dấu xóa.
  const live = new Set(files.map((f) => f.id))
  const gone: string[] = []
  let after: string | null = null
  for (;;) {
    let query = ctx.userDb.from('drive_resources').select('drive_file_id').eq('is_deleted', false)
      .order('drive_file_id').limit(500)
    if (after !== null) query = query.gt('drive_file_id', after)
    const { data, error } = await query
    if (error) throw error
    const rows = z.array(z.object({ drive_file_id: z.string() })).parse(data)
    if (!rows.length) break
    for (const row of rows) if (!live.has(row.drive_file_id)) gone.push(row.drive_file_id)
    after = rows[rows.length - 1]!.drive_file_id
  }
  const linked = await applyToResources(ctx, accessToken, files, gone)
  return { startToken, added: files.length, removed: gone.length, linked, mode: 'full' as const }
}

async function deltaSync(ctx: Ctx, accessToken: string, startToken: string) {
  const { changes, nextStartToken } = await listChangesSince(fetch, accessToken, startToken)
  const { upserts, removedIds } = planDriveChanges(changes)
  const linked = await applyToResources(ctx, accessToken, upserts, removedIds)
  return { startToken: nextStartToken, added: upserts.length, removed: removedIds.length, linked, mode: 'delta' as const }
}

async function saveStartToken(ctx: Ctx, startToken: string) {
  const { error } = await ctx.adminDb.from(TOKENS).update({ drive_start_page_token: startToken }).eq('user_id', ctx.userId)
  if (error) throw error
}

async function handle(body: z.infer<typeof BodySchema>, ctx: Ctx): Promise<Response> {
  switch (body.action) {
    case 'status': {
      const { data, error } = await ctx.adminDb.from(TOKENS).select('drive_start_page_token').eq('user_id', ctx.userId).maybeSingle()
      if (error) throw error
      return json({ connected: data !== null, initialSyncPending: data !== null && !data.drive_start_page_token })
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
      // Các bản PWA cũ vẫn nhận kết quả quét ngay trong phản hồi exchange.
      if (body.deferSync) return json({ connected: true })
      const sync = await fullSync(ctx, tokens.access_token)
      await saveStartToken(ctx, sync.startToken)
      // Chỉ access_token ngắn hạn đi về client
      return json({ accessToken: tokens.access_token, expiresIn: tokens.expires_in, sync: { mode: sync.mode, added: sync.added, removed: sync.removed, linked: sync.linked } })
    }
    case 'token':
    case 'sync': {
      const stored = await loadRefreshToken(ctx)
      if (!stored) return json({ error: 'Chưa kết nối Google Drive', reconnect: true }, 409)
      const tokens = await refreshAccessToken(fetch, ctx.google, stored.refreshToken)
      if (body.action === 'token') return json({ accessToken: tokens.access_token, expiresIn: tokens.expires_in })
      const full = body.action === 'sync' && body.full === true
      const sync = stored.startToken && !full ? await deltaSync(ctx, tokens.access_token, stored.startToken) : await fullSync(ctx, tokens.access_token)
      await saveStartToken(ctx, sync.startToken)
      return json({ sync: { mode: sync.mode, added: sync.added, removed: sync.removed, linked: sync.linked } })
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

    const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET')
    if (!clientSecret) return json({ error: 'StudyOS đang chờ cấu hình kết nối Google Drive. Bạn vẫn có thể mở tài liệu từ máy.' }, 503)

    const ctx: Ctx = {
      userId: data.user.id,
      userDb,
      adminDb: createClient(url, env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } }),
      google: { clientId: env('GOOGLE_CLIENT_ID'), clientSecret },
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
