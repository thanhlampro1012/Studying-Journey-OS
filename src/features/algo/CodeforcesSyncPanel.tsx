/** Lấy các bài đã nộp trên Codeforces về sổ (mỗi tài khoản 30 phút một lần). */
import { useState, type FormEvent } from 'react'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { useCodeforcesSync, type SyncOutcome } from './useAlgo'

const describe = (r: SyncOutcome) => {
  if (r.stale) return 'Codeforces đang bảo trì, tạm dùng dữ liệu lần trước.'
  if (r.cached) return 'Đã lấy trong 30 phút vừa rồi từ máy khác, không có gì mới.'
  return `Xong: thêm ${r.added} bài, cập nhật ${r.updated} bài.`
}

export function CodeforcesSyncPanel() {
  const { state, sync } = useCodeforcesSync()
  const [handle, setHandle] = useState(state.handle)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    sync.mutate(handle)
  }

  return (
    <form onSubmit={submit} aria-label="Đồng bộ Codeforces">
      <h2 className="text-lg font-bold">Lấy bài từ Codeforces</h2>
      <div className="mt-2 flex max-w-md items-end gap-2">
        <label htmlFor="cf-handle" className="sr-only">Codeforces</label>
        <input id="cf-handle" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="Tên tài khoản (handle)" autoComplete="off" spellCheck={false} className={cn(field, 'mt-0')} />
        <button type="submit" disabled={sync.isPending || !handle.trim()} className={cn(button.plain, 'min-h-10 shrink-0')}>{sync.isPending ? 'Đang lấy…' : 'Lấy bài'}</button>
      </div>
      <p className={cn('mt-1.5 text-sm', sync.isError ? 'text-destructive' : 'text-muted-foreground')} role={sync.isError ? 'alert' : 'status'}>
        {sync.isError
          ? sync.error.message
          : sync.data
            ? describe(sync.data)
            : state.lastSyncedAt
              ? `Lần gần nhất: ${new Date(state.lastSyncedAt).toLocaleString('vi-VN')}. Mỗi 30 phút lấy được một lần.`
              : 'Chỉ đọc danh sách bài đã nộp, không cần mật khẩu. Bài nào sai từ 2 lần trở lên mới qua sẽ được đánh dấu cần ôn lại.'}
      </p>
    </form>
  )
}
