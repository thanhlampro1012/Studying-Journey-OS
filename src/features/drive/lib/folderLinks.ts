/**
 * Biết khi nào phải quét lại toàn bộ Drive.
 *
 * Delta Sync chỉ báo những FILE thay đổi. Nếu người dùng gắn / đổi folder của môn trong StudyOS thì trên
 * Drive không có gì đổi, nên file cũ sẽ không bao giờ được gắn lại môn. Cách giải: lưu "chữ ký" của
 * bảng môn -> folder ở lần đồng bộ trước. Chữ ký khác -> lần sau gửi `full: true`.
 *
 * Chữ ký chỉ chứa id môn + id folder (không bí mật), lưu localStorage theo từng tài khoản.
 */
import { z } from 'zod'

interface SubjectFolder {
  id: string
  driveFolderId?: string | null | undefined
}

/** Sắp xếp để thứ tự môn trong danh sách không làm chữ ký đổi. */
export function folderSignature(subjects: readonly SubjectFolder[]): string {
  return subjects
    .filter((s) => s.driveFolderId)
    .map((s) => `${s.id}=${s.driveFolderId}`)
    .sort()
    .join('|')
}

const keyOf = (userId: string) => `studyos:drive-folders:${userId}`

export function readSyncedSignature(storage: Pick<Storage, 'getItem'>, userId: string): string | null {
  const parsed = z.string().max(20_000).safeParse(storage.getItem(keyOf(userId)))
  return parsed.success ? parsed.data : null
}

export function writeSyncedSignature(storage: Pick<Storage, 'setItem'>, userId: string, signature: string): void {
  try {
    storage.setItem(keyOf(userId), signature)
  } catch {
    // localStorage đầy / bị chặn: lần sau chỉ quét toàn bộ thêm một lần, không sao
  }
}

/**
 * Cần quét toàn bộ khi chữ ký khác lần trước. Chưa từng lưu (máy mới) mà cũng chưa môn nào gắn folder
 * thì không cần: Delta Sync bình thường là đủ.
 */
export function needsFullSync(current: string, synced: string | null): boolean {
  return synced === null ? current !== '' : current !== synced
}
