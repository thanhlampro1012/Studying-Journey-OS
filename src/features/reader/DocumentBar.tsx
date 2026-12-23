/** Thanh trên cùng của trang Đọc và ghi: chọn tài liệu, thêm tệp, gắn môn, mở bên cạnh, xóa; có tài khoản thì mở được Google Drive. */
import { lazy, Suspense, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CreateDocument } from '@/features/viewer/CreateDocument'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { useRepository } from '@/app/RepositoryProvider'
import { useSubjects } from '@/features/subjects/useSubjects'
import { googleClientId } from '@/lib/env'
import { useViewerStore } from '@/features/viewer/viewerStore'
import type { LocalDocument } from './lib/localDocuments'
import { formatBytes, readingProgressPct } from './lib/pdfFile'
import { useDocumentActions, useLocalDocuments } from './useReaderData'

interface Props {
  current: LocalDocument | null
  onSelect: (id: string | null) => void
}

const selectClass = cn(field, 'mt-0 min-h-9 w-auto min-w-0 text-sm')

// Chỉ Cloud Mode dùng tới -> tách chunk, Demo không tải
const DriveDialog = lazy(() => import('@/features/drive/DriveDialog').then((m) => ({ default: m.DriveDialog })))

export function DocumentBar({ current, onSelect }: Props) {
  const repo = useRepository()
  const driveEnabled = repo.mode === 'cloud' && googleClientId !== null
  const [params, setParams] = useSearchParams()
  // Vừa kết nối xong (/reader?drive=1 từ trang callback) -> mở sẵn danh sách Drive
  const [showDrive, setShowDrive] = useState(() => driveEnabled && params.has('drive'))
  const closeDrive = () => {
    setShowDrive(false)
    if (params.has('drive')) {
      params.delete('drive')
      setParams(params, { replace: true })
    }
  }
  const docs = useLocalDocuments()
  const subjects = useSubjects()
  const actions = useDocumentActions()
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const addFiles = async (files: FileList | null) => {
    setError(null)
    let lastId: string | null = null
    for (const file of Array.from(files ?? [])) {
      try {
        lastId = (await actions.add.mutateAsync({ file, subjectId: current?.subjectId ?? null })).id
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Không thêm được tệp')
      }
    }
    if (lastId) onSelect(lastId)
    if (fileInput.current) fileInput.current.value = '' // cho phép chọn lại cùng file
  }

  const remove = () => {
    if (!current || !window.confirm(`Xóa "${current.name}" khỏi máy này? Ghi chú vẫn được giữ.`)) return
    actions.remove.mutate(current.id)
    onSelect(null)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2">
      <select value={current?.id ?? ''} onChange={(e) => onSelect(e.target.value || null)} aria-label="Chọn tài liệu" className={cn(selectClass, 'max-w-80 flex-1 font-semibold')}>
        <option value="">Chọn tài liệu</option>
        {docs.data?.map((d) => (
          <option key={d.id} value={d.id}>{d.name}{d.totalPages ? ` (đã đọc ${readingProgressPct(d.lastPage, d.totalPages)}%)` : ''}</option>
        ))}
      </select>

      {current && (
        <>
          <select value={current.subjectId ?? ''} onChange={(e) => actions.setSubject.mutate({ id: current.id, subjectId: e.target.value || null })} aria-label="Môn học của tài liệu" className={selectClass}>
            <option value="">Không gắn môn</option>
            {subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button type="button" onClick={() => useViewerStore.getState().show(current.id)} title="Xem kèm khi sang trang khác" className={button.quiet}>Kẹp sang bên</button>
          <button type="button" onClick={remove} title={`Xóa khỏi máy này (${formatBytes(current.sizeBytes)})`} aria-label="Xóa tài liệu khỏi máy" className={cn(button.quiet, 'text-muted-foreground hover:text-destructive')}>Xóa</button>
        </>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <CreateDocument onOpen={(id) => { onSelect(id); useViewerStore.getState().show(id) }} />
        {driveEnabled && <button type="button" onClick={() => setShowDrive(true)} className={button.plain}>Google Drive</button>}
        <button type="button" onClick={() => fileInput.current?.click()} disabled={actions.add.isPending} className={button.main}>{actions.add.isPending ? 'Đang thêm…' : 'Thêm tệp'}</button>
      </div>
      {showDrive && (
        <Suspense fallback={null}>
          <DriveDialog onClose={closeDrive} onOpened={onSelect} />
        </Suspense>
      )}
      <input ref={fileInput} type="file" multiple hidden aria-label="Thêm tệp vào trang đọc" onChange={(e) => void addFiles(e.target.files)} />
      {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
    </div>
  )
}
