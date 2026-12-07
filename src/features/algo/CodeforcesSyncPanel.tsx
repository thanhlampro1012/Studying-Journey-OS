/** Ô đồng bộ Codeforces: nhập handle -> kéo bài đã nộp về Algo Tracker (throttle 30 phút). */
import { useState, type FormEvent } from 'react'
import { RefreshCw } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
import { useCodeforcesSync, type SyncOutcome } from './useAlgo'

const describe = (r: SyncOutcome) => {
  if (r.stale) return 'Codeforces đang bảo trì — đang hiển thị dữ liệu lần đồng bộ trước.'
  if (r.cached) return 'Đã đồng bộ trong 30 phút qua (từ thiết bị khác) — dữ liệu đã mới nhất.'
  return `Đồng bộ xong: ${r.added} bài mới, ${r.updated} bài cập nhật.`
}

export function CodeforcesSyncPanel() {
  const repo = useRepository()
  const { state, sync } = useCodeforcesSync()
  const [handle, setHandle] = useState(state.handle)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    sync.mutate(handle)
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-xl border border-border bg-card p-3" aria-label="Đồng bộ Codeforces">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="cf-handle" className="text-sm font-medium">
          Codeforces
        </label>
        <input
          id="cf-handle"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="handle của bạn"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-sm outline-none focus:border-primary"
        />
        <button type="submit" disabled={sync.isPending || !handle.trim()} className="flex items-center gap-1.5 rounded-md bg-secondary px-3 py-1 text-sm hover:bg-secondary/70 disabled:opacity-50">
          <RefreshCw className={`size-4 ${sync.isPending ? 'animate-spin' : ''}`} aria-hidden /> {sync.isPending ? 'Đang đồng bộ…' : 'Đồng bộ'}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground" role={sync.isError ? 'alert' : 'status'}>
        {sync.isError
          ? sync.error.message
          : sync.data
            ? describe(sync.data)
            : state.lastSyncedAt
              ? `Lần cuối: ${new Date(state.lastSyncedAt).toLocaleString('vi-VN')} (handle ${state.handle}). Giới hạn 1 lần / 30 phút để không bị Codeforces chặn.`
              : repo.mode !== 'cloud'
                ? 'Kéo bài đã nộp từ API công khai của Codeforces. Bài AC sau ≥ 2 lần sai được đánh “Cần ôn lại”.'
                : 'Đồng bộ qua máy chủ (cache 30 phút, dùng chung mọi thiết bị). Bài AC sau ≥ 2 lần sai được đánh “Cần ôn lại”.'}
      </p>
    </form>
  )
}
