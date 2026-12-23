/**
 * Sổ lỗi sai: hay sai vì đâu, tìm kiếm, lọc, ghi lỗi mới.
 * Lazy-load (MarkdownView kéo theo KaTeX + shiki).
 */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BlankPage, PageTitle, button } from '@/components/paper'
import { SubjectFilter } from '@/components/SubjectFilter'
import { useSubjects } from '@/features/subjects/useSubjects'
import type { Mistake, RootCause } from '@/types/domain'
import { MistakeFormDialog } from './MistakeFormDialog'
import { MistakeItem } from './MistakeItem'
import { ROOT_CAUSES, filterMistakes, summarizeMistakes } from './lib/mistakes'
import { useMistakes } from './useMistakes'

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
      <PageTitle
        note={mistakes.data && (summary.open || summary.mastered) ? `Còn ${summary.open} lỗi chưa sửa, ${summary.mastered} lỗi đã sửa xong.` : undefined}
        actions={<button type="button" onClick={() => setEditing('new')} className={button.main}>Ghi một lỗi</button>}
      >
        Sổ lỗi sai
      </PageTitle>

      {/* Một lỗi thì chưa gọi là "hay" được */}
      {top && summary.byCause[top.value] >= 2 && (
        <p className="mb-5 border-l-4 border-destructive pl-4">
          Hay sai nhất vì <strong className="text-destructive">{top.label.toLocaleLowerCase('vi')}</strong> ({summary.byCause[top.value]} lỗi). {top.tip}
        </p>
      )}

      {all.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm lỗi, không cần dấu" aria-label="Tìm lỗi sai" className="min-h-9 min-w-0 flex-auto basis-48 rounded-md border bg-card px-3 text-sm" />
          <SubjectFilter value={subjectId} onChange={(id) => selectSubject(id ?? '')} />
          <select value={cause ?? ''} onChange={(e) => setCause((e.target.value || null) as RootCause | null)} aria-label="Lọc theo nguyên nhân" className="min-h-9 max-w-full rounded-md border bg-card px-2 text-sm">
            <option value="">Mọi nguyên nhân</option>
            {ROOT_CAUSES.map((r) => <option key={r.value} value={r.value}>{r.label} ({summary.byCause[r.value]})</option>)}
          </select>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={showMastered} onChange={(e) => setShowMastered(e.target.checked)} /> Hiện lỗi đã sửa
          </label>
        </div>
      )}

      {mistakes.isPending && <p className="text-sm text-muted-foreground">Đang mở sổ…</p>}
      {mistakes.isError && <p role="alert" className="text-sm text-destructive">Không tải được: {mistakes.error.message}</p>}
      {mistakes.data && all.length === 0 && (
        <BlankPage title="Chưa có lỗi nào">
          <p>Làm sai bài nào thì ghi lại bài đó: sai ở đâu, vì sao, làm đúng thế nào. Câu sai khi thi thử cũng tự vào sổ này.</p>
        </BlankPage>
      )}
      {all.length > 0 && visible.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {subjectId && scoped.length > 0 && summary.open === 0 && !showMastered ? 'Môn này sửa hết lỗi rồi. Bật “Hiện lỗi đã sửa” để xem lại.' : 'Không có lỗi nào khớp.'}
        </p>
      )}
      <ul className="stagger space-y-3">
        {visible.map((m) => (
          <MistakeItem key={m.id} mistake={m} subjectName={subjectName(m.subjectId)} onEdit={() => setEditing(m)} onNotice={setNotice} />
        ))}
      </ul>

      {notice && <p role="status" className="toast fixed bottom-24 right-6 z-40 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">{notice}</p>}
      {editing && <MistakeFormDialog mistake={editing === 'new' ? null : editing} defaultSubjectId={subjectId} onClose={() => setEditing(null)} />}
    </div>
  )
}
