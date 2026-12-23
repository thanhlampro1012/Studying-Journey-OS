/**
 * Google Drive phía client (chỉ Cloud Mode): gọi Edge Function `google-drive`, đọc `drive_resources`
 * (RLS), tải file về và GHIM vào kho tài liệu trên máy để đọc được cả khi offline. Google Docs/Sheets/Slides
 * không có "file gốc" -> xuất ra PDF qua Drive API.
 *
 * Access token (sống ~1 giờ) chỉ nằm trong RAM của tab: không localStorage, không sessionStorage.
 * Sắp hết hạn (< 5 phút) hoặc Google trả 401 -> xin token mới từ server; người dùng không phải
 * đăng nhập Google lại mỗi giờ (Bài toán 1, _BLUEPRINT/04).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getLocalDocumentStore, type LocalDocument } from '@/features/reader/lib/localDocuments'
import { readPages } from '@/repositories/supabase/readPages'
import { GOOGLE_EXPORTS, MAX_FILE_BYTES } from '@/features/viewer/lib/fileKind'
import { BrowsePageSchema, browseParams, toBrowseItem, type BrowseItem, type BrowseLocation } from './lib/driveBrowse'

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
  | { action: 'exchange'; code: string; redirectUri: string; deferSync: true }

async function call<T>(client: SupabaseClient, body: DriveBody, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await client.functions.invoke(FUNCTION, { body, timeout: body.action === 'sync' ? 150_000 : 30_000 })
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
  status: (client: SupabaseClient) => call(client, { action: 'status' }, z.object({ connected: z.boolean(), initialSyncPending: z.boolean().default(false) })),

  exchange: (client: SupabaseClient, code: string, redirectUri: string) =>
    call(client, { action: 'exchange', code, redirectUri, deferSync: true }, z.object({ connected: z.literal(true) })),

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
  mime_type: z.string().default('application/pdf'),
  file_size_bytes: z.number().nullable(),
  drive_modified_at: z.string().nullable(),
  subject_id: z.string().nullable(),
})

export interface DriveResource {
  id: string
  driveFileId: string
  name: string
  mimeType: string
  sizeBytes: number | null
  modifiedAt: string | null
  subjectId: string | null
}

export async function listDriveResources(client: SupabaseClient): Promise<DriveResource[]> {
  const rows = await readPages(ResourceRowSchema, (from, to, options) => client
    .from('drive_resources')
    .select('id, drive_file_id, file_name, mime_type, file_size_bytes, drive_modified_at, subject_id', options)
    .eq('is_deleted', false)
    .order('drive_modified_at', { ascending: false, nullsFirst: false }).order('id')
    .range(from, to))
  return rows.map((r) => ({
    id: r.id,
    driveFileId: r.drive_file_id,
    name: r.file_name,
    mimeType: r.mime_type,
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

/** Một trang nội dung của thư mục / mục chia sẻ / gần đây / tìm kiếm, đọc thẳng từ Drive API. */
export async function browseDrive(client: SupabaseClient, userId: string, loc: BrowseLocation, pageToken?: string): Promise<{ items: BrowseItem[]; nextPageToken: string | null }> {
  const res = await driveGet(client, userId, `https://www.googleapis.com/drive/v3/files?${browseParams(loc, pageToken).toString()}`)
  if (res.status === 404) throw new DriveError('Không tìm thấy thư mục này trên Drive (có thể đã bị xóa hoặc bạn mất quyền xem).', false)
  if (!res.ok) throw new DriveError(`Google Drive từ chối liệt kê thư mục (mã ${res.status}).`, res.status === 401)
  const page = BrowsePageSchema.parse(await res.json())
  return { items: page.files.map(toBrowseItem), nextPageToken: page.nextPageToken ?? null }
}

/** File thường: tải nguyên bản. Google Docs/Sheets/Slides: xuất ra `exportMime` (PDF). */
async function download(client: SupabaseClient, userId: string, fileId: string, exportMime?: string): Promise<ArrayBuffer> {
  const id = encodeURIComponent(fileId)
  const url = exportMime
    ? `https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=${encodeURIComponent(exportMime)}`
    : `https://www.googleapis.com/drive/v3/files/${id}?alt=media`
  const res = await driveGet(client, userId, url)
  if (res.status === 404) throw new DriveError('File không còn trên Drive (hoặc bạn đã mất quyền xem).', false)
  // Drive chỉ cho xuất file Google tối đa ~10 MB
  if (exportMime && res.status === 403) throw new DriveError('File Google này quá lớn để xuất ra PDF (giới hạn của Drive ~10 MB). Hãy mở trên Drive.', false)
  if (!res.ok) throw new DriveError(`Google Drive từ chối tải file (mã ${res.status}).`, false)
  return res.arrayBuffer()
}

/** Tên lưu trên máy: thêm đuôi .pdf cho bản xuất / PDF thiếu đuôi để nhận diện đúng loại. */
export function pinnedFileName(name: string, mimeType: string): string {
  const isPdf = mimeType === 'application/pdf' || GOOGLE_EXPORTS[mimeType] === 'application/pdf'
  return isPdf && !/\.pdf$/i.test(name) ? `${name}.pdf` : name
}

/**
 * Mở một file Drive trong Reader: đã ghim trước đó thì dùng ngay (không tốn mạng), chưa thì tải về
 * rồi lưu vào kho trên máy (validate như file tự thêm: chữ ký %PDF với PDF, dung lượng với mọi loại).
 */
export async function pinDriveFile(client: SupabaseClient, userId: string, resource: DriveResource): Promise<LocalDocument> {
  const store = getLocalDocumentStore()
  const existing = await store.findByDriveFileId(resource.driveFileId)
  if (existing) return existing
  // Biết trước kích thước -> không tải cả video vài GB rồi mới báo quá lớn
  if (resource.sizeBytes !== null && resource.sizeBytes > MAX_FILE_BYTES) throw new DriveError(`"${resource.name}" lớn hơn 150 MB, bạn mở trên Drive nhé.`, false)
  const exportMime = GOOGLE_EXPORTS[resource.mimeType]
  const data = await download(client, userId, resource.driveFileId, exportMime)
  const name = pinnedFileName(resource.name, resource.mimeType)
  return store.add({ name, size: data.byteLength, type: exportMime ?? resource.mimeType, arrayBuffer: async () => data }, resource.subjectId, {
    driveFileId: resource.driveFileId,
  })
}
