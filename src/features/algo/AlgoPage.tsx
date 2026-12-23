/**
 * Algo Tracker: thống kê (bấm để lọc) + đồng bộ Codeforces + danh sách bài với Snippet Vault.
 * Lazy-load (MarkdownView kéo theo shiki để tô màu snippet).
 */
import { useEffect, useMemo, useState } from 'react'
import { Code2, Plus, Search, X } from 'lucide-react'
import type { AlgoProblem, AlgoStatus } from '@/types/domain'
import { AlgoFormDialog } from './AlgoFormDialog'
import { AlgoItem } from './AlgoItem'
import { AlgoStatsPanel } from './AlgoStatsPanel'
import { CodeforcesSyncPanel } from './CodeforcesSyncPanel'
import { DriveImportPanel } from './DriveImportPanel'
import { filterAlgo, retryCandidates, summarizeAlgo } from './lib/algoStats'
import { useAlgoProblems } from './useAlgo'

export default function AlgoPage() {
  const problems = useAlgoProblems()
  const [status, setStatus] = useState<AlgoStatus | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<AlgoProblem | 'new' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 2500)
    return () => window.clearTimeout(id)
  }, [notice])

  const all = useMemo(() => problems.data ?? [], [problems.data])
  const summary = useMemo(() => summarizeAlgo(all), [all])
  const retry = useMemo(() => retryCandidates(all, 3), [all])
  const visible = useMemo(() => filterAlgo(all, { status, tag, query }), [all, status, tag, query])

  return (
    <div className="mx-auto max-w-3xl">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Code2 className="size-5 text-primary" aria-hidden /> Thuật toán
        </h1>
        <span className="text-sm text-muted-foreground">{summary.total} bài</span>
        <button type="button" onClick={() => setEditing('new')} className="ml-auto flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
          <Plus className="size-4" aria-hidden /> Thêm bài
        </button>
      </header>

      <CodeforcesSyncPanel />
      <DriveImportPanel />
      <AlgoStatsPanel summary={summary} activeStatus={status} activeTag={tag} onStatus={setStatus} onTag={setTag} />

      {retry.length > 0 && (
        <p className="mt-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          Nên giải lại: {retry.map((p) => p.externalId ?? p.title).join(', ')} — mở bài và bấm <strong>“Lên lịch giải lại”</strong> để SM-2 nhắc đúng lúc.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-md border border-border bg-background px-2">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài, mã bài, tag…" aria-label="Tìm bài thuật toán" className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none" />
        </label>
        {tag && (
          <button type="button" onClick={() => setTag(null)} className="flex items-center gap-1 rounded-full border border-primary bg-primary/15 px-2.5 py-1 text-xs">
            {tag} <X className="size-3" aria-label="Bỏ lọc tag" />
          </button>
        )}
      </div>

      {problems.isPending && <p className="mt-6 text-sm text-muted-foreground">Đang tải…</p>}
      {problems.isError && <p className="mt-6 text-sm text-destructive">Không tải được: {problems.error.message}</p>}
      {problems.data && visible.length === 0 && (
        <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {all.length === 0 ? 'Chưa có bài nào — đồng bộ Codeforces hoặc thêm bài thủ công.' : 'Không có bài nào khớp bộ lọc.'}
        </p>
      )}
      <ul className="stagger mt-4 space-y-2" aria-label="Danh sách bài">
        {visible.map((p) => (
          <AlgoItem key={p.id} problem={p} onEdit={() => setEditing(p)} onNotice={setNotice} />
        ))}
      </ul>

      {notice && (
        <p role="status" className="fixed bottom-24 right-6 toast rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background">
          {notice}
        </p>
      )}
      {editing && <AlgoFormDialog problem={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
