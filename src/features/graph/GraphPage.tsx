/**
 * Sơ đồ ghi chú: môn học, ghi chú (nối bằng [[wiki-link]]) và lỗi sai trong một mạng lưới.
 * Dữ liệu dựng bằng hàm thuần (graphModel), vị trí tính trong Web Worker (forceLayout). Lazy-load.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { BlankPage, PageTitle } from '@/components/paper'
import { SubjectFilter } from '@/components/SubjectFilter'
import { useAllMistakes } from '@/features/analytics/useAnalytics'
import { useNoteActions, useNotes } from '@/features/reader/useReaderData'
import { useSubjects } from '@/features/subjects/useSubjects'
import { GraphCanvas, Page } from './GraphCanvas'
import { adjacency, buildKnowledgeGraph, filterGraph, type GraphNode } from './lib/graphModel'
import { TALL_BOX, WIDE_BOX } from './lib/labelSpace'
import { useGraphLayout } from './useGraphLayout'

export default function GraphPage() {
  const navigate = useNavigate()
  const subjects = useSubjects()
  const notes = useNotes()
  const mistakes = useAllMistakes()
  const { create } = useNoteActions()
  const [subjectId, setSubjectId] = useState<string | null>(null)
  const [showMistakes, setShowMistakes] = useState(true)
  const [showGhosts, setShowGhosts] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const graph = useMemo(
    () =>
      subjects.data && notes.data && mistakes.data
        ? buildKnowledgeGraph({ subjects: subjects.data, notes: notes.data, mistakes: mistakes.data })
        : null,
    [subjects.data, notes.data, mistakes.data],
  )
  const visible = useMemo(() => (graph ? filterGraph(graph, { subjectId, showMistakes, showGhosts }) : null), [graph, subjectId, showMistakes, showGhosts])
  // Chọn khung một lần lúc mở trang: xoay máy giữa chừng thì sơ đồ vẫn đứng yên
  const [box] = useState(() => (window.matchMedia('(max-width: 639px)').matches ? TALL_BOX : WIDE_BOX))
  const positions = useGraphLayout(visible, box)

  const colorOf = (id: string | null) => subjects.data?.find((s) => s.id === id)?.colorHex ?? null
  const noteTitle = (id: string) => notes.data?.find((n) => n.id === id)?.title ?? id
  const linkCount = graph?.edges.filter((e) => e.kind === 'link').length ?? 0
  const ghosts = graph?.nodes.filter((n) => n.kind === 'ghost') ?? []

  /** Ghi chú chưa viết: tạo ngay (cùng môn với ghi chú đang trỏ tới nó) rồi mở ra viết. */
  const createFromGhost = (ghost: GraphNode) => {
    if (!graph) return
    const neighbour = [...(adjacency(graph).get(ghost.key) ?? [])]
      .map((k) => graph.nodes.find((n) => n.key === k))
      .find((n) => n?.kind === 'note')
    setError(null)
    create.mutate(
      { title: ghost.label, subjectId: neighbour?.subjectId ?? null, contentMd: `# ${ghost.label}\n\n` },
      {
        onSuccess: (note) => void navigate(`/reader?note=${encodeURIComponent(note.id)}`),
        onError: (e) => setError(e.message),
      },
    )
  }

  const open = (node: GraphNode) => {
    if (node.kind === 'note' && node.refId) void navigate(`/reader?note=${encodeURIComponent(node.refId)}`)
    else if (node.kind === 'mistake') void navigate(`/mistakes?q=${encodeURIComponent(node.label)}`)
    else if (node.kind === 'subject') void navigate('/')
    else if (node.kind === 'ghost' && !create.isPending) createFromGhost(node)
  }

  const loadError = [subjects, notes, mistakes].find((q) => q.isError)?.error

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle
        note={<>Viết <code className="rounded-sm bg-secondary px-1">[[tên một ghi chú khác]]</code> trong lúc ghi bài là hai trang được nối với nhau. {graph && `Hiện có ${notes.data?.length ?? 0} trang ghi chú và ${linkCount} chỗ nối.`}</>}
        actions={
          <>
            <SubjectFilter value={subjectId} onChange={setSubjectId} />
            <Tick label="Lỗi sai" checked={showMistakes} onChange={setShowMistakes} />
            <Tick label="Trang chưa viết" checked={showGhosts} onChange={setShowGhosts} />
          </>
        }
      >
        Sơ đồ ghi chú
      </PageTitle>

      {(loadError || error) && <p role="alert" className="mb-3 text-sm text-destructive">{loadError ? `Không tải được dữ liệu: ${loadError.message}` : error}</p>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_15rem]">
        {visible && positions ? (
          visible.nodes.length > 0 ? <GraphCanvas graph={visible} positions={positions} box={box} colorOf={colorOf} onOpen={open} /> : (
            <BlankPage title="Chưa có gì để nối">Sang trang Đọc và ghi, viết vài trang ghi chú rồi quay lại đây.</BlankPage>
          )
        ) : <div className="h-[min(68vh,640px)] animate-pulse bg-card" aria-busy />}

        <aside className="space-y-7">
          <ul className="space-y-1.5 text-sm" aria-label="Chú giải">
            <Legend shape={<circle r="6" className="fill-primary" />} text="Môn học" />
            <Legend shape={<Page className="fill-card stroke-foreground" />} text="Trang ghi chú" />
            <Legend shape={<Page className="fill-none stroke-muted-foreground [stroke-dasharray:2.5_2]" />} text="Có nhắc tới, chưa viết" />
            <Legend shape={<path d="M-5-5 5 5M5-5-5 5" className="stroke-destructive" strokeWidth="2.4" strokeLinecap="round" />} text="Lỗi sai" />
          </ul>
          {graph && graph.orphanNoteIds.length > 0 && (
            <Names title="Trang đứng một mình" note="Chưa nối với trang nào." items={graph.orphanNoteIds.map((id) => ({ key: id, label: noteTitle(id), open: () => void navigate(`/reader?note=${encodeURIComponent(id)}`) }))} />
          )}
          {ghosts.length > 0 && (
            <Names title="Nên viết tiếp" note="Bấm vào để mở một trang mới." disabled={create.isPending} items={ghosts.map((g) => ({ key: g.key, label: g.label, open: () => createFromGhost(g) }))} />
          )}
        </aside>
      </div>
    </div>
  )
}

function Names({ title, note, items, disabled }: { title: string; note: string; items: { key: string; label: string; open: () => void }[]; disabled?: boolean }) {
  return (
    <section>
      <h2 className="font-bold">{title}</h2>
      <p className="text-sm text-muted-foreground">{note}</p>
      <ul className="mt-1.5 border-t border-foreground/50 text-sm">
        {items.map((it) => (
          <li key={it.key} className="border-b border-border">
            <button type="button" disabled={disabled} onClick={it.open} className="w-full py-2 text-left font-medium text-primary hover:underline disabled:opacity-50">{it.label}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Tick({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-primary" /> {label}
    </label>
  )
}

function Legend({ shape, text }: { shape: ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <svg viewBox="-10 -10 20 20" className="size-5 shrink-0" aria-hidden>{shape}</svg>
      {text}
    </li>
  )
}
