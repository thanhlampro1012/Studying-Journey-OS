/**
 * Sao lưu / khôi phục dữ liệu Guest Mode ra file JSON.
 * Khôi phục là thao tác phá hủy (thay toàn bộ dữ liệu) nên luôn xem trước nội dung file rồi mới cho bấm xác nhận.
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, FileUp, X } from 'lucide-react'
import { z } from 'zod'
import { version as appVersion } from '../../../package.json'
import { backupBlob, backupCounts, backupFileName, BACKUP_SIZE_ERROR, MAX_BACKUP_BYTES, parseBackup, type BackupData, type StudyOSBackup } from '@/lib/backup/backupFormat'
import { getGuestRepository } from '@/repositories'

const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })

export function BackupDialog({ mode, resetDemo, onClose }: { mode: 'guest' | 'personal'; resetDemo: boolean; onClose: () => void }) {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [current, setCurrent] = useState<BackupData | null>(null)
  const [incoming, setIncoming] = useState<StudyOSBackup | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getGuestRepository(mode)
      .exportData()
      .then(setCurrent)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Không đọc được dữ liệu hiện tại'))
  }, [mode])

  const download = () => {
    if (!current) return
    const now = new Date()
    setError(null)
    setDone(null)
    let blob: Blob
    try {
      blob = backupBlob(current, now, appVersion)
    } catch (e) {
      setError(e instanceof Error && !(e instanceof z.ZodError) ? e.message : 'Chưa tạo được bản sao. Hãy kiểm tra dữ liệu trong sổ.')
      return
    }
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: backupFileName(now) })
    a.click()
    URL.revokeObjectURL(url)
    setDone(`Đã tải ${backupFileName(now)}`)
  }

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // chọn lại cùng file vẫn kích hoạt onChange
    setError(null)
    setDone(null)
    setIncoming(null)
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) return setError(BACKUP_SIZE_ERROR)
    setBusy(true)
    try {
      const result = parseBackup(await file.text())
      if (result.ok) setIncoming(result.backup)
      else setError(result.error)
    } catch {
      setError('Không đọc được bản sao. Hãy chọn lại file.')
    } finally {
      setBusy(false)
    }
  }

  const restore = async () => {
    if (!incoming) return
    setBusy(true)
    setError(null)
    try {
      await getGuestRepository(mode).restoreData(incoming.data)
      await queryClient.invalidateQueries({ queryKey: [mode] })
      setCurrent(incoming.data)
      setIncoming(null)
      setDone('Đã khôi phục. Mọi trang đã dùng dữ liệu mới.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Khôi phục thất bại — dữ liệu cũ vẫn giữ nguyên.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-title"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg space-y-5 rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <div className="flex items-center justify-between">
          <h2 id="backup-title" className="font-semibold">
            {resetDemo ? 'Đặt lại dữ liệu Demo?' : 'Sao lưu dữ liệu'}
          </h2>
          <button type="button" onClick={onClose} className="press-icon rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="Đóng" autoFocus>
            <X className="size-4" />
          </button>
        </div>

        <section className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {resetDemo ? 'Các mục bên dưới sẽ được thay bằng dữ liệu mẫu ban đầu. Hãy tải bản sao nếu muốn giữ phần đã học.' : 'Bản sao gồm dữ liệu học trong sổ đang mở. Hãy giữ riêng các tệp tài liệu khi đổi máy.'}
          </p>
          {current ? <Counts data={current} /> : <div className="h-16 animate-pulse rounded-md bg-secondary/60" />}
          <button type="button" onClick={download} disabled={!current || busy} className="pressable flex min-h-11 items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            <Download className="size-4" aria-hidden /> Tải file .json
          </button>
        </section>

        {resetDemo ? (
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} disabled={busy}>Hủy</button>
            <button type="button" className="rounded-md border border-destructive px-3 py-2 text-destructive" disabled={!current || busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await getGuestRepository(mode).reset()
                  await queryClient.invalidateQueries({ queryKey: [mode] })
                  onClose()
                } catch {
                  setError('Đặt lại thất bại. Hãy thử lại.')
                } finally {
                  setBusy(false)
                }
              }}>Xác nhận đặt lại Demo</button>
          </div>
        ) : <section className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-medium">Khôi phục từ file</h3>
          <input ref={fileRef} type="file" disabled={busy} accept="application/json,.json" className="sr-only" onChange={(e) => void pick(e)} aria-label="Chọn file sao lưu" />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="pressable flex min-h-11 items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50">
            <FileUp className="size-4" aria-hidden /> Chọn file sao lưu…
          </button>

          {incoming && (
            <div className="animate-enter space-y-3 rounded-lg border border-warning/40 bg-warning/5 p-3">
              <p className="text-sm">
                Bản sao lưu ngày <b>{fmtDateTime(incoming.exportedAt)}</b>
                <span className="text-muted-foreground"> · StudyOS {incoming.appVersion}</span>
              </p>
              <Counts data={incoming.data} />
              <p className="text-xs text-muted-foreground">Toàn bộ dữ liệu hiện tại sẽ bị thay bằng nội dung file này.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => void restore()} disabled={busy} className="pressable rounded-md border border-destructive/50 bg-destructive/15 px-3 py-1.5 text-sm font-medium text-destructive hover:bg-destructive/25 disabled:opacity-50">
                  {busy ? 'Đang khôi phục…' : 'Thay thế dữ liệu hiện tại'}
                </button>
                <button type="button" onClick={() => setIncoming(null)} className="pressable rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary">
                  Hủy
                </button>
              </div>
            </div>
          )}
        </section>}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="text-sm text-success">
            {done}
          </p>
        )}
      </div>
    </div>
  )
}

function Counts({ data }: { data: BackupData }) {
  return (
    <dl className="grid grid-cols-4 gap-x-3 gap-y-1.5 text-xs">
      {backupCounts(data).map(({ label, count }) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{count}</dd>
        </div>
      ))}
    </dl>
  )
}
