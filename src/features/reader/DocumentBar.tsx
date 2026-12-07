/** Thanh trên cùng của Reader: chọn tài liệu, thêm file (mọi loại), gắn môn, mở ở panel bên, xóa; Cloud Mode: mở Google Drive. */
import { lazy, Suspense, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CreateDocument } from '@/features/viewer/CreateDocument'
import { FileUp, HardDrive, PanelRight, Trash2 } from 'lucide-react'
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

const selectClass = 'min-w-0 rounded-md border border-border bg-background px-2 py-1 text-sm'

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
        setError(e instanceof Error ? e.message : 'Không thêm được file')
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
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      <select value={current?.id ?? ''} onChange={(e) => onSelect(e.target.value || null)} aria-label="Chọn tài liệu" className={`${selectClass} max-w-72 flex-1`}>
        <option value="">— Chọn tài liệu —</option>
        {docs.data?.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} {d.totalPages ? `· ${readingProgressPct(d.lastPage, d.totalPages)}%` : ''}
          </option>
        ))}
      </select>

      {current && (
        <>
          <select
            value={current.subjectId ?? ''}
            onChange={(e) => actions.setSubject.mutate({ id: current.id, subjectId: e.target.value || null })}
            aria-label="Môn học của tài liệu"
            className={selectClass}
          >
            <option value="">Không gắn môn</option>
            {subjects.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <span className="text-xs text-muted-foreground">{formatBytes(current.sizeBytes)}</span>
          <button
            type="button"
            onClick={() => useViewerStore.getState().show(current.id)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Mở ở panel bên (xem kèm khi sang trang khác)"
            title="Mở ở panel bên"
          >
            <PanelRight className="size-4" />
          </button>
          <button type="button" onClick={remove} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive" aria-label="Xóa tài liệu khỏi máy">
            <Trash2 className="size-4" />
          </button>
        </>
      )}

      <CreateDocument onOpen={(id) => { onSelect(id); useViewerStore.getState().show(id) }} />
      {driveEnabled && (
        <button
          type="button"
          onClick={() => setShowDrive(true)}
          className="pressable ml-auto flex items-center gap-1.5 rounded-md border border-border px-3 py-1 text-sm hover:bg-secondary"
        >
          <HardDrive className="size-4" aria-hidden /> Google Drive
        </button>
      )}
      {showDrive && (
        <Suspense fallback={null}>
          <DriveDialog onClose={closeDrive} onOpened={onSelect} />
        </Suspense>
      )}

      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        disabled={actions.add.isPending}
        className={`${driveEnabled ? '' : 'ml-auto '}flex items-center gap-1.5 rounded-md bg-primary px-3 py-1 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60`}
      >
        <FileUp className="size-4" aria-hidden /> {actions.add.isPending ? 'Đang thêm…' : 'Thêm file'}
      </button>
      <input ref={fileInput} type="file" multiple hidden aria-label="Thêm file vào Reader" onChange={(e) => void addFiles(e.target.files)} />
      {error && (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
