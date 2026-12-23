/** Sổ bài thuật toán: một bài gợi ý, danh sách lọc được, biểu đồ độ khó và chỗ lấy bài từ Codeforces. Lazy-load. */
import { useEffect, useMemo, useState } from 'react'
import { Stacks } from '@/components/Stacks'
import { BlankPage, PageTitle, Sheet, button } from '@/components/paper'
import { field } from '@/components/Dialog'
import { cn } from '@/lib/cn'
import type { AlgoProblem, AlgoStatus } from '@/types/domain'
import { AlgoFormDialog } from './AlgoFormDialog'
import { AlgoItem } from './AlgoItem'
import { CodeforcesSyncPanel } from './CodeforcesSyncPanel'
import { DriveImportPanel } from './DriveImportPanel'
import { ALGO_STATUSES, filterAlgo, summarizeAlgo } from './lib/algoStats'
import { NextProblem } from './NextProblem'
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
  const summary = useMemo(() => summarizeAlgo(all, all.length * 20), [all])
  const visible = useMemo(() => filterAlgo(all, { status, tag, query }), [all, status, tag, query])
  const solved = summary.byStatus.solved + summary.byStatus.needs_review
  const tabs = [{ value: null, label: 'Tất cả', count: summary.total }, ...ALGO_STATUSES.map((s) => ({ ...s, count: summary.byStatus[s.value] }))]

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle
        note={summary.total > 0 ? `Trong sổ có ${summary.total} bài, đã giải được ${solved}.` : undefined}
        actions={<button type="button" onClick={() => setEditing('new')} className={button.main}>Thêm bài</button>}
      >
        Thuật toán
      </PageTitle>

      {problems.isPending && <div className="h-40 animate-pulse bg-card" aria-busy />}
      {problems.isError && <p role="alert" className="text-sm text-destructive">Không tải được: {problems.error.message}</p>}
      {problems.data && all.length === 0 && (
        <BlankPage title="Sổ chưa có bài nào">Lấy các bài đã nộp từ Codeforces ở ô bên dưới, hoặc bấm “Thêm bài” để ghi từng bài.</BlankPage>
      )}

      {all.length > 0 && (
        <>
          <NextProblem problems={all} />

          <div className="mt-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="flex flex-wrap gap-x-4" role="group" aria-label="Lọc theo trạng thái">
              {tabs.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={status === t.value}
                  onClick={() => setStatus(t.value)}
                  className={cn('min-h-10 border-b-2 text-sm', status === t.value ? 'border-primary font-bold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}
                >
                  {t.label} <span className="tabular-nums">{t.count}</span>
                </button>
              ))}
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tên bài, mã bài" aria-label="Tìm bài thuật toán" className={cn(field, 'mt-0 sm:w-44')} />
              {summary.tags.length > 0 && (
                <select value={tag ?? ''} onChange={(e) => setTag(e.target.value || null)} aria-label="Lọc theo dạng bài" className={cn(field, 'mt-0 sm:w-44')}>
                  <option value="">Mọi dạng bài</option>
                  {summary.tags.map((t) => <option key={t.tag} value={t.tag}>{t.tag} ({t.solved}/{t.total})</option>)}
                </select>
              )}
            </div>
          </div>
          {visible.length > 0 ? (
            <Sheet className="mt-3">
              <ul className="divide-y divide-border" aria-label="Danh sách bài">
                {visible.map((p) => <AlgoItem key={p.id} problem={p} onEdit={() => setEditing(p)} onNotice={setNotice} />)}
              </ul>
            </Sheet>
          ) : <p className="mt-6 text-sm text-muted-foreground">Không có bài nào khớp. Thử bỏ bớt điều kiện lọc.</p>}

          {summary.ratingBuckets.length > 1 && (
            <section className="mt-10" aria-labelledby="rating-title">
              <h2 id="rating-title" className="text-lg font-bold">Bài đã giải, xếp theo độ khó</h2>
              <p className="mb-2 text-sm text-muted-foreground">Trung bình {summary.avgSolvedRating}, khó nhất {summary.maxSolvedRating}.</p>
              <Stacks unit="bài" items={summary.ratingBuckets.map((b) => ({ key: String(b.from), label: String(b.from), value: b.solved }))} />
            </section>
          )}
        </>
      )}

      <div className="mt-10 space-y-8">
        <CodeforcesSyncPanel />
        <DriveImportPanel />
      </div>

      {notice && <p role="status" className="toast fixed bottom-24 right-6 rounded-md bg-foreground px-3.5 py-2 text-sm font-medium text-background">{notice}</p>}
      {editing && <AlgoFormDialog problem={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
