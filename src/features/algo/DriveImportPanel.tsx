/**
 * Nhập bài từ folder Google Drive của một môn (VD: CP14) vào Algo Tracker.
 * Chỉ hiện ở Cloud Mode, khi đã kết nối Drive và có môn gắn folder. Hai bước: "Xem trước" -> "Nhập".
 */
import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FolderInput } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
import { listDriveFolders } from '@/features/drive/driveService'
import { useDriveSession, useDriveStatus } from '@/features/drive/useDrive'
import { useSubjects } from '@/features/subjects/useSubjects'
import { normalizeVi } from '@/lib/search'
import type { NewAlgoProblem } from '@/types/domain'
import { planDriveImport } from './lib/driveImport'
import { useAlgoProblems } from './useAlgo'

/** Gợi ý sẵn môn có tên giống lập trình thi đấu. */
const CP_HINT = /(^|\s)(cp|competitive|lap trinh thi dau|thuat toan)/

export function DriveImportPanel() {
  const session = useDriveSession()
  const status = useDriveStatus()
  const subjects = useSubjects()
  const problems = useAlgoProblems()
  const repo = useRepository()
  const queryClient = useQueryClient()

  const withFolder = useMemo(() => (subjects.data ?? []).filter((s) => s.driveFolderId), [subjects.data])
  const [picked, setPicked] = useState<string | null>(null)
  const subject = withFolder.find((s) => s.id === picked) ?? withFolder.find((s) => CP_HINT.test(normalizeVi(s.name))) ?? withFolder[0]

  const preview = useMutation({
    mutationFn: async (): Promise<NewAlgoProblem[]> => {
      if (!session || !subject?.driveFolderId) return []
      const folders = await listDriveFolders(session.client, session.userId)
      const existing = new Set((problems.data ?? []).map((p) => p.externalId).filter((id): id is string => id !== null))
      return planDriveImport({ id: subject.driveFolderId, name: subject.name }, folders, existing)
    },
  })
  const commit = useMutation({
    mutationFn: (items: NewAlgoProblem[]) => repo.algoProblems.upsertMany(items),
    onSuccess: () => {
      preview.reset()
      return queryClient.invalidateQueries({ queryKey: [repo.mode, 'algo'] })
    },
  })

  if (!session || status.data?.connected !== true || withFolder.length === 0 || !subject) return null

  const items = preview.data
  const error = preview.error ?? commit.error

  return (
    <section className="mt-3 rounded-xl border border-border bg-card p-3" aria-label="Nhập bài từ Google Drive">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="drive-import-subject" className="flex items-center gap-1.5 text-sm font-medium">
          <FolderInput className="size-4 text-muted-foreground" aria-hidden /> Nhập từ Drive
        </label>
        <select
          id="drive-import-subject"
          value={subject.id}
          onChange={(e) => {
            setPicked(e.target.value)
            preview.reset()
          }}
          className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm outline-none focus:border-primary"
        >
          {withFolder.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {items && items.length > 0 ? (
          <button
            type="button"
            onClick={() => commit.mutate(items)}
            disabled={commit.isPending}
            className="pressable rounded-md bg-primary px-3 py-1 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {commit.isPending ? 'Đang nhập…' : `Nhập ${items.length} bài`}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => preview.mutate()}
            disabled={preview.isPending}
            className="pressable rounded-md bg-secondary px-3 py-1 text-sm hover:bg-secondary/70 disabled:opacity-60"
          >
            {preview.isPending ? 'Đang đọc Drive…' : 'Xem trước'}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground" role={error ? 'alert' : 'status'}>
        {error
          ? error.message
          : commit.data
            ? `Đã nhập ${commit.data.added} bài. Lọc theo tag buổi (VD "buoi1") ở thanh thống kê.`
            : items
              ? items.length === 0
                ? 'Không có bài mới: mọi folder bài trong Drive đã có trong danh sách.'
                : `Sẽ thêm: ${items
                    .slice(0, 4)
                    .map((p) => p.title)
                    .join(', ')}${items.length > 4 ? ` và ${items.length - 4} bài khác` : ''}. Bài đã có không bị ghi đè.`
              : 'Mỗi folder bài (VD "1. Reversort") thành một bài "Cần làm", tag theo tháng/buổi, link mở thẳng folder bài.'}
      </p>
    </section>
  )
}
