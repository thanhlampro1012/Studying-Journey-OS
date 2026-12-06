/**
 * Nhập bài Competitive Programming từ cây folder Google Drive vào Algo Tracker. Hàm thuần.
 *
 * Folder CP thường xếp kiểu `CP14/Thang12/Buoi1/1. Reversort/...`:
 *  - folder có tiền tố số ("1. Reversort", "4) Fruit") = MỘT BÀI, không đi sâu hơn (bên trong là code/test);
 *  - folder không còn folder con = cũng là một bài (người dùng đặt tên không đánh số);
 *  - các folder ở giữa (Thang12, Buoi1) thành TAG để lọc theo buổi.
 * `externalId = gd-<id folder>` + platform `custom`: cặp này là duy nhất trong DB, nên nhập lại không
 * tạo bài trùng, và đổi tên folder trên Drive vẫn nhận ra là bài cũ.
 */
import type { NewAlgoProblem } from '@/types/domain'
import { driveFolderUrl } from '@/features/subjects/lib/driveFolder'

export interface DriveFolderNode {
  id: string
  name: string
  parents?: string[] | undefined
}

const NUMBERED = /^\s*\d+\s*[.)-]\s*/
/** Chặn cây lạ (vòng lặp / quá sâu). Cây CP thật chỉ 3–4 tầng. */
const MAX_DEPTH = 12

/** `externalId` tối đa 40 ký tự; ID folder Drive thường 33 ký tự -> "gd-" + ID vừa đủ (cắt phòng ID dài bất thường). */
export const driveProblemId = (folderId: string) => `gd-${folderId}`.slice(0, 40)

/** "Thang 12" -> "thang-12": cùng kiểu với tag sẵn có (chữ thường, không khoảng trắng). */
export function toTag(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40)
}

export function problemTitle(folderName: string): string {
  const stripped = folderName.replace(NUMBERED, '').trim()
  return (stripped || folderName.trim()).slice(0, 200)
}

const byName = (a: DriveFolderNode, b: DriveFolderNode) => a.name.localeCompare(b.name, 'vi', { numeric: true })

/**
 * @param existingExternalIds externalId đã có trong Algo Tracker -> bỏ qua (không ghi đè trạng thái bạn đã sửa)
 * @returns bài mới theo thứ tự trên Drive (Thang11 trước Thang12, "2." trước "10.")
 */
export function planDriveImport(
  root: { id: string; name: string },
  folders: readonly DriveFolderNode[],
  existingExternalIds: ReadonlySet<string>,
): NewAlgoProblem[] {
  const children = new Map<string, DriveFolderNode[]>()
  for (const f of folders) {
    for (const p of f.parents ?? []) {
      const list = children.get(p) ?? []
      list.push(f)
      children.set(p, list)
    }
  }

  const out: NewAlgoProblem[] = []
  const seen = new Set<string>([root.id])
  const walk = (parentId: string, path: string[], depth: number) => {
    if (depth > MAX_DEPTH) return
    for (const f of [...(children.get(parentId) ?? [])].sort(byName)) {
      if (seen.has(f.id)) continue
      seen.add(f.id)
      const kids = children.get(f.id) ?? []
      if (NUMBERED.test(f.name) || kids.length === 0) {
        const externalId = driveProblemId(f.id)
        if (!existingExternalIds.has(externalId)) {
          out.push({
            platform: 'custom',
            externalId,
            title: problemTitle(f.name),
            url: driveFolderUrl(f.id),
            status: 'todo',
            tags: [toTag(root.name), ...path.map(toTag)],
          })
        }
      } else {
        walk(f.id, [...path, f.name], depth + 1)
      }
    }
  }
  walk(root.id, [], 0)
  return out
}
