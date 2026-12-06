/**
 * Folder Google Drive của môn học: người dùng dán link (copy từ thanh địa chỉ hoặc "Chia sẻ > Sao chép
 * đường liên kết") hoặc dán thẳng ID. Hàm thuần -> unit test được, dùng chung cho form và thẻ môn.
 */

/** ID file/folder Drive: chữ, số, `-`, `_`; thực tế dài 19–44 ký tự. Đặt sàn 10 để bắt dán nhầm. */
const ID = /^[A-Za-z0-9_-]{10,100}$/

export type DriveFolderParse = { ok: true; id: string | null } | { ok: false; message: string }

/**
 * Nhận:
 *  - rỗng -> `null` (gỡ folder);
 *  - ID trần: `18OfRyCX0hmV3njg42MFKk9JX2hzH1RuB`;
 *  - `https://drive.google.com/drive/folders/<id>` (kể cả `/drive/u/1/folders/<id>?usp=sharing`);
 *  - `https://drive.google.com/open?id=<id>`.
 * Link tới FILE (`/file/d/<id>`) bị từ chối: gắn nhầm file thì không có PDF nào khớp, khó phát hiện.
 */
export function parseDriveFolderInput(raw: string): DriveFolderParse {
  const input = raw.trim()
  if (input === '') return { ok: true, id: null }
  if (ID.test(input)) return { ok: true, id: input }

  let url: URL
  try {
    url = new URL(input)
  } catch {
    return { ok: false, message: 'Dán link folder Google Drive hoặc ID của folder' }
  }
  if (url.hostname !== 'drive.google.com') return { ok: false, message: 'Link phải thuộc drive.google.com' }
  if (url.pathname.includes('/file/')) return { ok: false, message: 'Đây là link tới một file, hãy dán link của folder' }

  const fromPath = /\/folders\/([^/?#]+)/.exec(url.pathname)?.[1]
  const id = fromPath ?? url.searchParams.get('id')
  if (id && ID.test(id)) return { ok: true, id }
  return { ok: false, message: 'Không tìm thấy ID folder trong link' }
}

export const driveFolderUrl = (id: string): string => `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`
