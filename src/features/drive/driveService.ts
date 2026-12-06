/**
 * Google Drive phía client (chỉ Cloud Mode): gọi Edge Function `google-drive`, đọc `drive_resources`
 * (RLS), tải PDF về và GHIM vào kho tài liệu trên máy để đọc được cả khi offline.
 *
 * Access token (sống ~1 giờ) chỉ nằm trong RAM của tab: không localStorage, không sessionStorage.
 * Sắp hết hạn (< 5 phút) hoặc Google trả 401 -> xin token mới từ server; người dùng không phải
 * đăng nhập Google lại mỗi giờ (Bài toán 1, _BLUEPRINT/04).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getLocalDocumentStore, type LocalDocument } from '@/features/reader/lib/localDocuments'

const FUNCTION = 'google-drive'
const REFRESH_MARGIN_MS = 5 * 60_000

export class DriveError extends Error {
  constructor(
    message: string,
    /** Quyền đã hết hiệu lực / chưa kết nối -> UI hiện nút "Kết nối Google Drive". */
    readonly reconnect: boolean,
  ) {
    super(message)
    this.name = 'DriveError'
  }
}

const ErrorBodySchema = z.object({ error: z.string(), reconnect: z.boolean().optional() })
const SyncSummarySchema = z.object({
  mode: z.enum(['full', 'delta']),
  added: z.number().int(),
  removed: z.number().int(),
  /** Số file gắn được môn nhờ folder. Function bản cũ (chưa deploy lại) không trả -> 0. */
  linked: z.number().int().default(0),
})
export type SyncSummary = z.infer<typeof SyncSummarySchema>
const TokenSchema = z.object({ accessToken: z.string().min(1), expiresIn: z.number().int().positive() })

type DriveBody =
  | { action: 'status' | 'token' | 'disconnect' }
  | { action: 'sync'; full?: boolean }
  | { action: 'exchange'; code: string; redirectUri: string }

async function call<T>(client: SupabaseClient, body: DriveBody, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await client.functions.invoke(FUNCTION, { body })
  if (error) {
    // FunctionsHttpError giữ Response gốc trong `context`: đọc thông báo tiếng Việt server gửi
    const context: unknown = (error as { context?: unknown }).context
    if (context instanceof Response) {
      const parsed = ErrorBodySchema.safeParse(await context.json().catch(() => null))
      if (parsed.success) throw new DriveError(parsed.data.error, parsed.data.reconnect ?? false)
    }
    throw new DriveError('Không kết nối được máy chủ Google Drive. Kiểm tra mạng rồi thử lại.', false)
  }
  return schema.parse(data)
}

let cached: { userId: string; token: string; expiresAt: number } | null = null

function remember(userId: string, t: z.infer<typeof TokenSchema>) {
  cached = { userId, token: t.accessToken, expiresAt: Date.now() + t.expiresIn * 1000 }
}

export function forgetDriveToken(): void {
  cached = null
}

async function accessToken(client: SupabaseClient, userId: string, force = false): Promise<string> {
  if (!force && cached?.userId === userId && cached.expiresAt - Date.now() > REFRESH_MARGIN_MS) return cached.token
  const t = await call(client, { action: 'token' }, TokenSchema)
  remember(userId, t)
  return t.accessToken
}

/** Access token cho Google Picker (cùng token trong RAM, không xin thêm quyền). */
export const getDriveAccessToken = (client: SupabaseClient, userId: string) => accessToken(client, userId)

export const driveApi = {
  status: (client: SupabaseClient) => call(client, { action: 'status' }, z.object({ connected: z.boolean() })),

  exchange: async (client: SupabaseClient, userId: string, code: string, redirectUri: string): Promise<SyncSummary> => {
    const r = await call(client, { action: 'exchange', code, redirectUri }, TokenSchema.extend({ sync: SyncSummarySchema }))
    remember(userId, r)
    return r.sync
  },

  /** `full` = quét lại toàn bộ để gắn lại môn theo folder (khi folder của môn vừa đổi). */
  sync: async (client: SupabaseClient, full = false) =>
    (await call(client, { action: 'sync', full }, z.object({ sync: SyncSummarySchema }))).sync,

  disconnect: async (client: SupabaseClient) => {
    forgetDriveToken()
    await call(client, { action: 'disconnect' }, z.object({ connected: z.literal(false) }))
  },
}

const ResourceRowSchema = z.object({
  id: z.string(),
  drive_file_id: z.string().min(1),
  file_name: z.string(),
  file_size_bytes: z.number().nullable(),
  drive_modified_at: z.string().nullable(),
  subject_id: z.string().nullable(),
})

export interface DriveResource {
  id: string
  driveFileId: string
  name: string
  sizeBytes: number | null
  modifiedAt: string | null
  subjectId: string | null
}

export async function listDriveResources(client: SupabaseClient): Promise<DriveResource[]> {
  const { data, error } = await client
    .from('drive_resources')
    .select('id, drive_file_id, file_name, file_size_bytes, drive_modified_at, subject_id')
    .eq('is_deleted', false)
    .order('drive_modified_at', { ascending: false, nullsFirst: false })
    .limit(500)
  if (error) throw new DriveError('Không đọc được danh sách tài liệu Drive.', false)
  return z.array(ResourceRowSchema).parse(data).map((r) => ({
    id: r.id,
    driveFileId: r.drive_file_id,
    name: r.file_name,
    sizeBytes: r.file_size_bytes,
    modifiedAt: r.drive_modified_at,
    subjectId: r.subject_id,
  }))
}

/** GET tới Drive API bằng access token trong RAM; 401 (token hết hạn sớm) -> xin token mới đúng một lần. */
async function driveGet(client: SupabaseClient, userId: string, url: string): Promise<Response> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${await accessToken(client, userId)}` } })
  if (res.status !== 401) return res
  return fetch(url, { headers: { Authorization: `Bearer ${await accessToken(client, userId, true)}` } })
}

const FolderPageSchema = z.object({
  files: z.array(z.object({ id: z.string().min(1), name: z.string(), parents: z.array(z.string()).optional() })).default([]),
  nextPageToken: z.string().optional(),
})
export type DriveFolder = z.infer<typeof FolderPageSchema>['files'][number]

/**
 * Mọi folder (id, tên, cha) trong Drive: 1–2 request cho cả cây, thay vì hỏi từng folder một
 * (cây CP 2 tháng × 8 buổi × 5 bài ~ 100 folder = 100 request). Chỉ cần quyền `drive.readonly` đã có.
 */
export async function listDriveFolders(client: SupabaseClient, userId: string): Promise<DriveFolder[]> {
  const out: DriveFolder[] = []
  let pageToken: string | undefined
  for (let page = 0; page < 20; page++) {
    const params = new URLSearchParams({
      q: "mimeType='application/vnd.google-apps.folder' and trashed=false",
      fields: 'nextPageToken,files(id,name,parents)',
      pageSize: '1000',
      spaces: 'drive',
    })
    if (pageToken) params.set('pageToken', pageToken)
    const res = await driveGet(client, userId, `https://www.googleapis.com/drive/v3/files?${params.toString()}`)
    if (!res.ok) throw new DriveError(`Google Drive từ chối liệt kê folder (mã ${res.status}).`, res.status === 401)
    const data = FolderPageSchema.parse(await res.json())
    out.push(...data.files)
    if (!data.nextPageToken) break
    pageToken = data.nextPageToken
  }
  return out
}

async function download(client: SupabaseClient, userId: string, fileId: string): Promise<ArrayBuffer> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
  const res = await driveGet(client, userId, url)
  if (res.status === 404) throw new DriveError('File không còn trên Drive (hoặc bạn đã mất quyền xem).', false)
  if (!res.ok) throw new DriveError(`Google Drive từ chối tải file (mã ${res.status}).`, false)
  return res.arrayBuffer()
}

/**
 * Mở một file Drive trong Reader: đã ghim trước đó thì dùng ngay (không tốn mạng), chưa thì tải về
 * rồi lưu vào kho trên máy (validate chữ ký %PDF + dung lượng như file tự thêm).
 */
export async function pinDriveFile(client: SupabaseClient, userId: string, resource: DriveResource): Promise<LocalDocument> {
  const store = getLocalDocumentStore()
  const existing = await store.findByDriveFileId(resource.driveFileId)
  if (existing) return existing
  const data = await download(client, userId, resource.driveFileId)
  const name = resource.name.toLowerCase().endsWith('.pdf') ? resource.name : `${resource.name}.pdf`
  return store.add({ name, size: data.byteLength, arrayBuffer: async () => data }, resource.subjectId, { driveFileId: resource.driveFileId })
}
