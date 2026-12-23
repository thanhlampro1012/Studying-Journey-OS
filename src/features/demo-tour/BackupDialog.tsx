/**
 * Sao lưu / khôi phục sổ trên máy ra một tệp JSON.
 * Khôi phục là thao tác phá hủy (thay toàn bộ dữ liệu) nên luôn xem trước nội dung file rồi mới cho bấm xác nhận.
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Dialog } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { z } from 'zod'
import { version as appVersion } from '../../../package.json'
import { backupBlob, backupCounts, backupFileName, BACKUP_SIZE_ERROR, MAX_BACKUP_BYTES, parseBackup, type BackupData, type StudyOSBackup } from '@/lib/backup/backupFormat'
import { getGuestRepository } from '@/repositories'

/** Lỗi của Zod là một khối JSON cho lập trình viên, không đưa ra cho người dùng. */
const readable = (e: unknown, fallback: string) => (e instanceof Error && !(e instanceof z.ZodError) ? e.message : fallback)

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
      .catch((e: unknown) => setError(readable(e, 'Có mục trong sổ bị hỏng nên chưa sao lưu được. Tải lại trang rồi thử lần nữa.')))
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
      setError(readable(e, 'Chưa tạo được bản sao. Có mục trong sổ bị hỏng.'))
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
      setError('Không đọc được bản sao. Chọn lại tệp khác nhé.')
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
      setError(readable(e, 'Chưa khôi phục được, dữ liệu cũ vẫn giữ nguyên.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    setBusy(true)
    try {
      await getGuestRepository(mode).reset()
      await queryClient.invalidateQueries({ queryKey: [mode] })
      onClose()
    } catch {
      setError('Chưa đặt lại được. Thử lại nhé.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={resetDemo ? 'Đặt lại sổ mẫu?' : 'Sao lưu sổ'} onClose={onClose}>
      <div className="space-y-5">
        <section>
          <p className="text-sm">
            {resetDemo
              ? 'Mọi thứ trong sổ mẫu trở về như lúc mới mở. Muốn giữ phần đã học thì tải bản sao trước.'
              : 'Tải cả sổ về thành một tệp để cất đi hoặc mang sang máy khác. Giáo trình PDF và các tệp đã mở không nằm trong bản sao này.'}
          </p>
          {current ? <Counts data={current} /> : <div className="mt-3 h-16 animate-pulse bg-secondary" />}
          <button type="button" onClick={download} disabled={!current || busy} className={cn(resetDemo ? button.plain : button.main, 'mt-4')}>Tải bản sao về máy</button>
        </section>

        {resetDemo ? (
          <footer className="flex justify-end border-t border-border pt-4">
            <button type="button" disabled={!current || busy} onClick={() => void reset()} className={danger}>Đặt lại sổ mẫu</button>
          </footer>
        ) : (
          <section className="border-t border-border pt-4">
            <h3 className="font-bold">Mở lại từ bản sao</h3>
            <input ref={fileRef} type="file" disabled={busy} accept="application/json,.json" className="sr-only" onChange={(e) => void pick(e)} aria-label="Chọn file sao lưu" />
            {!incoming && <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={cn(button.plain, 'mt-2')}>Chọn tệp bản sao</button>}

            {incoming && (
              <div className="animate-enter mt-3 border-l-4 border-warning bg-warning/10 px-4 py-3 text-sm">
                <p>Bản sao ngày <b>{fmtDateTime(incoming.exportedAt)}</b>.</p>
                <Counts data={incoming.data} />
                <p className="mt-3">Mọi thứ đang có trong sổ sẽ bị thay bằng bản sao này.</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => void restore()} disabled={busy} className={danger}>{busy ? 'Đang mở…' : 'Thay bằng bản sao'}</button>
                  <button type="button" onClick={() => setIncoming(null)} className={button.quiet}>Thôi</button>
                </div>
              </div>
            )}
          </section>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {done && <p role="status" className="text-sm text-success">{done}</p>}
      </div>
    </Dialog>
  )
}

const danger = cn(button.plain, 'border-destructive text-destructive')

/** "4 môn học, 12 ghi chú, 30 thẻ ôn": chỉ kể những gì có. */
function Counts({ data }: { data: BackupData }) {
  const has = backupCounts(data).filter((c) => c.count > 0)
  return <p className="mt-2 text-sm text-muted-foreground">{has.length ? `Trong sổ có ${has.map((c) => `${c.count} ${c.label.toLocaleLowerCase('vi')}`).join(', ')}.` : 'Sổ còn trống.'}</p>
}
