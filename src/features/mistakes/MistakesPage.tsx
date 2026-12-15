/**
 * Kho lỗi sai: thống kê nguyên nhân gốc (bấm để lọc), tìm kiếm, ghi nhận lỗi mới.
 * Lazy-load (MarkdownView kéo theo KaTeX + shiki).
 */
import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, TriangleAlert } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import type { Mistake, RootCause } from '@/types/domain'
import { MistakeFormDialog } from './MistakeFormDialog'
import { MistakeItem } from './MistakeItem'
import { ROOT_CAUSES, filterMistakes, summarizeMistakes } from './lib/mistakes'
import { useMistakes } from './useMistakes'

const control = 'rounded-md border border-border bg-background px-2 py-1 text-sm'

export default function MistakesPage() {
  const mistakes = useMistakes()
  const subjects = useSubjects()
  const [params, setParams] = useSearchParams()
  const requested = params.get('subject')
  const subjectId = subjects.isPending ? requested : subjects.data?.find((subject) => subject.id === requested)?.id ?? null
  const selectSubject = (id: string) => {
    const next = new URLSearchParams(params)
    if (id) next.set('subject', id)
    else next.delete('subject')
    setParams(next, { replace: true })
  }
  const [cause, setCause] = useState<RootCause | null>(null)
  // ?q=<tiêu đề> (mở từ Knowledge Graph): tìm sẵn lỗi đó, kể cả khi đã thành thạo
  const [showMastered, setShowMastered] = useState(() => params.has('q'))
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [editing, setEditing] = useState<Mistake | 'new' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 2500)
    return () => window.clearTimeout(id)
  }, [notice])

  // useMemo: `?? []` / `.filter` tạo mảng MỚI mỗi lần render -> các useMemo phía dưới sẽ tính lại vô ích
  const all = useMemo(() => mistakes.data ?? [], [mistakes.data])
  const scoped = useMemo(() => (subjectId ? all.filter((m) => m.subjectId === subjectId) : all), [all, subjectId])
  const summary = useMemo(() => summarizeMistakes(scoped), [scoped])
  const visible = useMemo(() => filterMistakes(all, { subjectId, cause, showMastered, query }), [all, subjectId, cause, showMastered, query])
  const subjectName = (id: string | null) => subjects.data?.find((s) => s.id === id)?.name ?? null
  const top = ROOT_CAUSES.find((r) => r.value === summary.topCause)

  return (
    <div className="mx-auto max-w-3xl">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <TriangleAlert className="size-5 text-primary" aria-hidden /> Kho lỗi sai
        </h1>
        {/* chỉ hiện khi đã có dữ liệu — tránh nháy "0 chưa khắc phục" lúc đang tải */}
        {mistakes.data ? (
          <span className="text-sm text-muted-foreground">
            {summary.open} chưa khắc phục · {summary.mastered} đã khắc phục
          </span>
        ) : (
          <span className="h-4 w-40 animate-pulse rounded bg-secondary/60" aria-hidden />
        )}
        <button type="button" onClick={() => setEditing('new')} className="ml-auto flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
          <Plus className="size-4" aria-hidden /> Ghi nhận lỗi
        </button>
      </header>

      {top && (
        <p className="mt-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          Điểm yếu lớn nhất hiện tại: <strong>{top.label}</strong> ({summary.byCause[top.value]} lỗi). <span className="text-muted-foreground">{top.tip}</span>
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo nguyên nhân gốc">
        {ROOT_CAUSES.map((r) => (
          <button
            key={r.value}
            type="button"
            aria-pressed={cause === r.value}
            onClick={() => setCause(cause === r.value ? null : r.value)}
            className={cn('rounded-full border px-2.5 py-1 text-xs', cause === r.value ? 'border-primary bg-primary/15 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}
          >
            {r.label} <span className="tabular-nums opacity-70">{summary.byCause[r.value]}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-auto basis-48 items-center gap-2 rounded-md border border-border bg-background px-2 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm lỗi (không cần dấu)…" aria-label="Tìm lỗi sai" className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none" />
        </label>
        <select value={subjectId ?? ''} onChange={(e) => selectSubject(e.target.value)} aria-label="Lọc theo môn" className={cn(control, 'min-h-11 max-w-full')}>
          <option value="">Tất cả môn</option>
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground">
          <input type="checkbox" checked={showMastered} onChange={(e) => setShowMastered(e.target.checked)} /> Hiện đã khắc phục
        </label>
      </div>

      {mistakes.isPending && <p className="mt-6 text-sm text-muted-foreground">Đang tải…</p>}
      {mistakes.isError && <p className="mt-6 text-sm text-destructive">Không tải được: {mistakes.error.message}</p>}
      {mistakes.data && visible.length === 0 && (
        <p role="status" className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {all.length === 0 ? 'Chưa có lỗi sai nào — ghi lại ngay khi làm sai bài tập để không sai lần hai.'
            : subjectId && scoped.length > 0 && summary.open === 0 && !showMastered
              ? 'Bạn đã khắc phục hết lỗi của môn này. Bật “Hiện đã khắc phục” để xem lại.'
              : 'Không có lỗi nào khớp bộ lọc.'}
        </p>
      )}
      <ul className="stagger mt-4 space-y-2">
        {visible.map((m) => (
          <MistakeItem key={m.id} mistake={m} subjectName={subjectName(m.subjectId)} onEdit={() => setEditing(m)} onNotice={setNotice} />
        ))}
      </ul>

      {notice && (
        <p role="status" className="fixed bottom-24 right-6 toast rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background">
          {notice}
        </p>
      )}
      {editing && <MistakeFormDialog mistake={editing === 'new' ? null : editing} defaultSubjectId={subjectId} onClose={() => setEditing(null)} />}
    </div>
  )
}
