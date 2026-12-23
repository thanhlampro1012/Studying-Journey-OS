/**
 * Nhập bài từ folder Google Drive của một môn (VD: CP14) vào sổ bài thuật toán.
 * Chỉ hiện ở Cloud Mode, khi đã kết nối Drive và có môn gắn folder. Hai bước: "Xem trước" -> "Nhập".
 */
import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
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
    <section aria-label="Nhập bài từ Google Drive">
      <h2 className="text-lg font-bold">Lấy bài từ Google Drive</h2>
      <div className="mt-2 flex max-w-md items-end gap-2">
        <label htmlFor="drive-import-subject" className="sr-only">Lấy từ thư mục của môn</label>
        <select
          id="drive-import-subject"
          value={subject.id}
          onChange={(e) => {
            setPicked(e.target.value)
            preview.reset()
          }}
          className={cn(field, 'mt-0')}
        >
          {withFolder.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {items && items.length > 0 ? (
          <button type="button" onClick={() => commit.mutate(items)} disabled={commit.isPending} className={cn(button.main, 'min-h-10 shrink-0')}>{commit.isPending ? 'Đang nhập…' : `Nhập ${items.length} bài`}</button>
        ) : (
          <button type="button" onClick={() => preview.mutate()} disabled={preview.isPending} className={cn(button.plain, 'min-h-10 shrink-0')}>{preview.isPending ? 'Đang đọc…' : 'Xem trước'}</button>
        )}
      </div>
      <p className={cn('mt-1.5 text-sm', error ? 'text-destructive' : 'text-muted-foreground')} role={error ? 'alert' : 'status'}>
        {error
          ? error.message
          : commit.data
            ? `Đã nhập ${commit.data.added} bài. Muốn xem riêng một buổi thì chọn ở ô “Mọi dạng bài”.`
            : items
              ? items.length === 0
                ? 'Không có bài mới, thư mục nào trong Drive cũng đã có trong sổ.'
                : `Sẽ thêm: ${items.slice(0, 4).map((p) => p.title).join(', ')}${items.length > 4 ? ` và ${items.length - 4} bài khác` : ''}. Bài đã có giữ nguyên.`
              : 'Mỗi thư mục bài, như “1. Reversort”, thành một bài chưa làm.'}
      </p>
    </section>
  )
}
