/**
 * Duyệt Google Drive theo thư mục (giống giao diện Drive) — logic thuần, không gọi mạng.
 * Gọi thẳng Drive API bằng access token trong RAM (quyền `drive.readonly` đã có), nên thấy đúng cây
 * thư mục hiện tại trên Drive, kể cả file chưa từng đồng bộ.
 */
import { z } from 'zod'
import { GOOGLE_EXPORTS } from '@/features/viewer/lib/fileKind'

export const FOLDER_MIME = 'application/vnd.google-apps.folder'
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut'

/** Đang xem đâu: một thư mục ('root' = Drive của tôi), mục được chia sẻ, gần đây, hoặc kết quả tìm kiếm. */
export type BrowseLocation =
  | { kind: 'folder'; id: string }
  | { kind: 'shared' }
  | { kind: 'recent' }
  | { kind: 'search'; text: string }

export const locationKey = (loc: BrowseLocation): string =>
  loc.kind === 'folder' ? `folder:${loc.id}` : loc.kind === 'search' ? `search:${loc.text}` : loc.kind

/** Chuỗi trong `q` của Drive API nằm giữa dấu nháy đơn: phải escape `\` và `'`. */
export const escapeQuery = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")

const FIELDS = 'nextPageToken,files(id,name,mimeType,size,modifiedTime,shortcutDetails(targetId,targetMimeType))'
export const PAGE_SIZE = 200

export function browseParams(loc: BrowseLocation, pageToken?: string): URLSearchParams {
  const p = new URLSearchParams({ fields: FIELDS, pageSize: String(PAGE_SIZE), supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' })
  switch (loc.kind) {
    case 'folder':
      p.set('q', `'${escapeQuery(loc.id)}' in parents and trashed=false`)
      p.set('orderBy', 'folder,name_natural') // thư mục trước, tên theo thứ tự tự nhiên (Bài 2 < Bài 10)
      break
    case 'shared':
      p.set('q', 'sharedWithMe=true and trashed=false')
      p.set('orderBy', 'sharedWithMeTime desc')
      break
    case 'recent':
      p.set('q', `mimeType!='${FOLDER_MIME}' and trashed=false`)
      p.set('orderBy', 'viewedByMeTime desc')
      break
    case 'search':
      p.set('q', `name contains '${escapeQuery(loc.text.trim())}' and trashed=false`)
      break
  }
  if (pageToken) p.set('pageToken', pageToken)
  return p
}

const RawFileSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  mimeType: z.string(),
  size: z.string().optional(), // Drive trả kích thước dạng chuỗi
  modifiedTime: z.string().optional(),
  shortcutDetails: z.object({ targetId: z.string().min(1), targetMimeType: z.string() }).optional(),
})
export const BrowsePageSchema = z.object({ files: z.array(RawFileSchema).default([]), nextPageToken: z.string().optional() })

export interface BrowseItem {
  /** id dùng để mở / vào thư mục: shortcut thì là id của file/thư mục đích. */
  id: string
  name: string
  mimeType: string
  isFolder: boolean
  isShortcut: boolean
  sizeBytes: number | null
  modifiedAt: string | null
}

export function toBrowseItem(raw: z.infer<typeof RawFileSchema>): BrowseItem {
  const target = raw.mimeType === SHORTCUT_MIME ? raw.shortcutDetails : undefined
  const mimeType = target?.targetMimeType ?? raw.mimeType
  const size = raw.size !== undefined ? Number(raw.size) : NaN
  return {
    id: target?.targetId ?? raw.id,
    name: raw.name,
    mimeType,
    isFolder: mimeType === FOLDER_MIME,
    isShortcut: target !== undefined,
    sizeBytes: Number.isFinite(size) ? size : null,
    modifiedAt: raw.modifiedTime ?? null,
  }
}

/** File Google không xuất được (Forms, Sites, Maps...) hoặc shortcut hỏng -> không mở trong app. */
export function isOpenable(item: BrowseItem): boolean {
  if (item.isFolder) return false
  if (item.mimeType === SHORTCUT_MIME) return false
  return !item.mimeType.startsWith('application/vnd.google-apps.') || item.mimeType in GOOGLE_EXPORTS
}

/** Kết quả tìm kiếm / chia sẻ không có orderBy theo thư mục: tự xếp thư mục lên trước, giữ thứ tự còn lại. */
export function foldersFirst(items: readonly BrowseItem[]): BrowseItem[] {
  return [...items.filter((i) => i.isFolder), ...items.filter((i) => !i.isFolder)]
}

/**
 * Môn của file mở từ trình duyệt: thư mục gần nhất trên đường dẫn đang là folder của một môn.
 * Giống cách Edge Function suy môn khi đồng bộ (gần nhất thắng).
 */
export function subjectForPath(path: readonly { id: string }[], subjects: readonly { id: string; driveFolderId?: string | null }[]): string | null {
  for (let i = path.length - 1; i >= 0; i--) {
    const hit = subjects.find((s) => s.driveFolderId && s.driveFolderId === path[i]?.id)
    if (hit) return hit.id
  }
  return null
}
