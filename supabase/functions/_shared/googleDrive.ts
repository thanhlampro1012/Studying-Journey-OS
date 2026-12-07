/**
 * Gọi Google OAuth + Drive API và Delta Sync (Bài toán 1 + 2, _BLUEPRINT/04).
 * `fetch` được truyền vào -> unit test chạy bằng fetch giả, không gọi Google thật.
 * Mọi phản hồi từ Google đều validate bằng Zod trước khi dùng.
 *
 * Delta Sync: lần đầu liệt kê toàn bộ tài liệu xem được trong app (files.list) và lấy `startPageToken`; từ đó trở đi chỉ hỏi
 * `changes.list(pageToken)` = "có gì thay đổi kể từ lần trước", rồi lưu `newStartPageToken` cho lần sau.
 */
import { z } from 'zod'

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>

const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const DRIVE = 'https://www.googleapis.com/drive/v3'
export const PDF_MIME = 'application/pdf'

/**
 * Loại file app xem trực tiếp được (viewer phía client): PDF, ảnh, văn bản/code, âm thanh, video, JSON,
 * Word/Excel/PowerPoint (.docx/.xlsx/.pptx) và Google Docs/Sheets/Slides (client xuất ra PDF).
 * Office đời cũ (.doc/.xls/.ppt) không đọc được trên trình duyệt -> không đồng bộ.
 */
const EXACT_MIMES = [
  PDF_MIME,
  'application/json', 'application/geo+json', 'application/x-ipynb+json',
  'application/epub+zip', 'application/zip', 'application/x-zip-compressed', 'application/java-archive',
  'application/x-tex', 'application/x-latex', 'application/vnd.google-apps.drawing',
  ...['text', 'spreadsheet', 'presentation', 'text-template', 'spreadsheet-template', 'presentation-template']
    .map((subtype) => 'application/vnd.oasis.opendocument.' + subtype),
  ...['word.document', 'word.template', 'excel.sheet', 'excel.template', 'powerpoint.presentation', 'powerpoint.slideshow', 'powerpoint.template']
    .map((subtype) => 'application/vnd.ms-' + subtype + '.macroEnabled.12'),
  ...['wordprocessingml.template', 'spreadsheetml.template', 'presentationml.slideshow', 'presentationml.template']
    .map((subtype) => 'application/vnd.openxmlformats-officedocument.' + subtype),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.google-apps.document',
  'application/vnd.google-apps.spreadsheet',
  'application/vnd.google-apps.presentation',
]
const MIME_PREFIXES = ['image/', 'text/', 'audio/', 'video/']

export function isViewableMime(mime: string): boolean {
  return EXACT_MIMES.includes(mime) || MIME_PREFIXES.some((p) => mime.startsWith(p))
}

/** Điều kiện `q` của Drive API tương ứng với isViewableMime. */
export const VIEWABLE_QUERY = `trashed=false and (${[
  ...EXACT_MIMES.map((m) => `mimeType='${m}'`),
  ...MIME_PREFIXES.map((p) => `mimeType contains '${p}'`),
].join(' or ')})`
/** Chặn vòng lặp phân trang vô hạn nếu Google trả token lạ: 50 trang × 1000 = 50.000 file. */
const MAX_PAGES = 50

export class GoogleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** `invalid_grant` = người dùng đã thu hồi quyền / token hết hạn hẳn -> phải kết nối lại. */
    readonly code: string,
  ) {
    super(message)
    this.name = 'GoogleApiError'
  }
}

async function readJson<T>(res: Response, schema: z.ZodType<T>): Promise<T> {
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = z.object({ error: z.union([z.string(), z.object({ message: z.string() })]) }).safeParse(body)
    const code = err.success ? (typeof err.data.error === 'string' ? err.data.error : 'api_error') : 'http_error'
    const message = err.success && typeof err.data.error !== 'string' ? err.data.error.message : `Google API ${res.status}`
    throw new GoogleApiError(message, res.status, code)
  }
  return schema.parse(body)
}

const TokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().int().positive(),
  refresh_token: z.string().min(1).optional(),
  scope: z.string().default(''),
})
export type TokenResponse = z.infer<typeof TokenResponseSchema>

export interface OAuthClient {
  clientId: string
  clientSecret: string
}

export async function exchangeCode(f: Fetch, client: OAuthClient, code: string, redirectUri: string): Promise<TokenResponse> {
  const res = await f(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: client.clientId,
      client_secret: client.clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }).toString(),
  })
  return readJson(res, TokenResponseSchema)
}

export async function refreshAccessToken(f: Fetch, client: OAuthClient, refreshToken: string): Promise<TokenResponse> {
  const res = await f(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: client.clientId,
      client_secret: client.clientSecret,
      grant_type: 'refresh_token',
    }).toString(),
  })
  return readJson(res, TokenResponseSchema)
}

/** Thu hồi quyền phía Google khi người dùng bấm "Ngắt kết nối" (lỗi thì bỏ qua: vẫn xóa token ở DB). */
export async function revokeToken(f: Fetch, token: string): Promise<void> {
  await f(OAUTH_REVOKE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token }).toString(),
  }).catch(() => undefined)
}

export const DriveFileSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  mimeType: z.string(),
  size: z.string().regex(/^\d+$/).optional(), // Drive trả số byte dạng chuỗi
  modifiedTime: z.string().optional(),
  trashed: z.boolean().optional(),
  /** Folder cha trực tiếp. Có thể vắng (file được chia sẻ mà ta không thấy folder cha). */
  parents: z.array(z.string()).optional(),
})
export type DriveFile = z.infer<typeof DriveFileSchema>

const FILE_FIELDS = 'id,name,mimeType,size,modifiedTime,trashed,parents'
export const FOLDER_MIME = 'application/vnd.google-apps.folder'

const FileListSchema = z.object({ files: z.array(DriveFileSchema).default([]), nextPageToken: z.string().optional() })

const ChangeSchema = z.object({ fileId: z.string().min(1), removed: z.boolean().optional(), file: DriveFileSchema.optional() })
export type DriveChange = z.infer<typeof ChangeSchema>
const ChangeListSchema = z.object({
  changes: z.array(ChangeSchema).default([]),
  nextPageToken: z.string().optional(),
  newStartPageToken: z.string().optional(),
})

const auth = (accessToken: string) => ({ headers: { Authorization: `Bearer ${accessToken}` } })

export async function getStartPageToken(f: Fetch, accessToken: string): Promise<string> {
  const res = await f(`${DRIVE}/changes/startPageToken`, auth(accessToken))
  return (await readJson(res, z.object({ startPageToken: z.string().min(1) }))).startPageToken
}

async function listFiles<T>(f: Fetch, accessToken: string, q: string, fields: string, schema: z.ZodType<{ files: T[]; nextPageToken?: string | undefined }>): Promise<T[]> {
  const files: T[] = []
  let pageToken: string | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({ q, fields: `incompleteSearch,nextPageToken,files(${fields})`, pageSize: '1000', spaces: 'drive' })
    if (pageToken) params.set('pageToken', pageToken)
    const res = await f(`${DRIVE}/files?${params.toString()}`, auth(accessToken))
    const data = await readJson(res, schema.and(z.object({ incompleteSearch: z.boolean().optional() })))
    if (data.incompleteSearch) throw new GoogleApiError('Google chưa trả đủ danh sách. Hãy thử đồng bộ lại.', 502, 'partial_listing')
    files.push(...data.files)
    if (!data.nextPageToken) return files
    pageToken = data.nextPageToken
  }
  throw new GoogleApiError('Drive còn trang chưa đọc. Hãy thử đồng bộ lại.', 502, 'partial_listing')
}

/** Lần đồng bộ đầu tiên: mọi tài liệu xem được trong app, chưa vào thùng rác. */
export function listAllDocuments(f: Fetch, accessToken: string): Promise<DriveFile[]> {
  return listFiles(f, accessToken, VIEWABLE_QUERY, FILE_FIELDS, FileListSchema)
}

const FolderListSchema = z.object({
  files: z.array(z.object({ id: z.string().min(1), parents: z.array(z.string()).optional() })).default([]),
  nextPageToken: z.string().optional(),
})

/**
 * Cây folder dạng "con -> các cha". Chỉ lấy `id,parents` nên rất nhẹ (số folder ít hơn số file nhiều).
 * Dùng để biết một PDF nằm SÂU bên trong folder của môn nào (CP14/Thang12/Buoi1/Bai/x.pdf).
 */
export async function listFolderParents(f: Fetch, accessToken: string): Promise<Map<string, string[]>> {
  const folders = await listFiles(f, accessToken, `mimeType='${FOLDER_MIME}' and trashed=false`, 'id,parents', FolderListSchema)
  return new Map(folders.map((x) => [x.id, x.parents ?? []]))
}

/** Đi ngược tối đa ngần này tầng. Chặn vòng lặp nếu dữ liệu Drive lạ (một folder có thể có nhiều cha). */
const MAX_DEPTH = 32

/**
 * Tìm môn của một file: đi ngược lên từ folder cha theo chiều rộng (BFS), gặp folder môn nào GẦN NHẤT
 * thì chọn môn đó. Gần nhất thắng -> folder môn con lồng trong folder môn cha vẫn đúng môn con.
 * Không thuộc folder môn nào -> null.
 */
export function resolveSubjectId(
  parents: readonly string[] | undefined,
  folderParents: ReadonlyMap<string, readonly string[]>,
  subjectByFolder: ReadonlyMap<string, string>,
): string | null {
  if (subjectByFolder.size === 0 || !parents?.length) return null
  const seen = new Set<string>()
  let level: readonly string[] = parents
  for (let depth = 0; depth < MAX_DEPTH && level.length > 0; depth++) {
    const next: string[] = []
    for (const id of level) {
      if (seen.has(id)) continue
      seen.add(id)
      const subject = subjectByFolder.get(id)
      if (subject) return subject
      next.push(...(folderParents.get(id) ?? []))
    }
    level = next
  }
  return null
}

/** Các lần sau: chỉ những thay đổi kể từ `pageToken`; trả kèm token cho lần đồng bộ tiếp theo. */
export async function listChangesSince(f: Fetch, accessToken: string, startToken: string): Promise<{ changes: DriveChange[]; nextStartToken: string }> {
  const changes: DriveChange[] = []
  let pageToken = startToken
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      pageToken,
      fields: `nextPageToken,newStartPageToken,changes(fileId,removed,file(${FILE_FIELDS}))`,
      pageSize: '1000',
      spaces: 'drive',
    })
    const res = await f(`${DRIVE}/changes?${params.toString()}`, auth(accessToken))
    const data = await readJson(res, ChangeListSchema)
    changes.push(...data.changes)
    if (data.newStartPageToken) return { changes, nextStartToken: data.newStartPageToken }
    if (!data.nextPageToken) break
    pageToken = data.nextPageToken
  }
  // Hết trang mà không có newStartPageToken (hiếm): đồng bộ lại từ token cuối, không mất thay đổi
  return { changes, nextStartToken: pageToken }
}

export const isLiveDocument = (file: DriveFile | undefined): file is DriveFile => !!file && isViewableMime(file.mimeType) && !file.trashed

/**
 * Gộp danh sách thay đổi thành việc cần làm với bảng `drive_resources`. Một file có thể đổi nhiều lần
 * trong cùng đợt: chỉ thay đổi CUỐI CÙNG có giá trị. Bị xóa, vào thùng rác hoặc không còn là loại xem được -> đánh dấu xóa.
 */
export function planDriveChanges(changes: DriveChange[]): { upserts: DriveFile[]; removedIds: string[] } {
  const last = new Map<string, DriveChange>()
  for (const c of changes) last.set(c.fileId, c)
  const upserts: DriveFile[] = []
  const removedIds: string[] = []
  for (const c of last.values()) {
    if (!c.removed && isLiveDocument(c.file)) upserts.push(c.file)
    else removedIds.push(c.fileId)
  }
  return { upserts, removedIds }
}

/**
 * File Drive -> hàng `drive_resources` (không đụng tiến độ đọc).
 * `subject_id` suy ra từ folder (xem `resolveSubjectId`): file chuyển ra khỏi folder môn thì về null.
 */
export function toResourceRow(userId: string, file: DriveFile, subjectId: string | null) {
  return {
    user_id: userId,
    drive_file_id: file.id,
    file_name: file.name.slice(0, 300),
    mime_type: file.mimeType,
    file_size_bytes: file.size ? Number(file.size) : null,
    drive_modified_at: file.modifiedTime ?? null,
    subject_id: subjectId,
    is_deleted: false,
  }
}
