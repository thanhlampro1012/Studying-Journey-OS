/**
 * Đồ thị tri thức (Chặng 5): môn học, ghi chú (nối bằng [[wiki-link]]) và lỗi sai trong một mạng lưới.
 * Dữ liệu dựng bằng hàm thuần (graphModel), vị trí tính trong Web Worker (forceLayout). Lazy-load.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Network } from 'lucide-react'
import { useAllMistakes } from '@/features/analytics/useAnalytics'
import { useNoteActions, useNotes } from '@/features/reader/useReaderData'
import { useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import { GraphCanvas } from './GraphCanvas'
import { adjacency, buildKnowledgeGraph, filterGraph, type GraphNode } from './lib/graphModel'
import { useGraphLayout } from './useGraphLayout'

const chip = 'pressable rounded-full border px-2.5 py-1 text-xs'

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
  const positions = useGraphLayout(visible)

  const activeSubjects = subjects.data?.filter((s) => !s.isArchived) ?? []
  const colorOf = (id: string | null) => subjects.data?.find((s) => s.id === id)?.colorHex ?? null
  const noteTitle = (id: string) => notes.data?.find((n) => n.id === id)?.title ?? id
  const linkCount = graph?.edges.filter((e) => e.kind === 'link').length ?? 0
  const ghosts = graph?.nodes.filter((n) => n.kind === 'ghost') ?? []

  /** Ghi chú chưa viết: tạo ngay (cùng môn với ghi chú đang trỏ tới nó) rồi mở trong Reader. */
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
    <div className="mx-auto max-w-6xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Network className="size-5 text-primary" aria-hidden /> Đồ thị tri thức
          </h1>
          <p className="text-sm text-muted-foreground">
            Viết <code className="rounded bg-secondary px-1 text-[12px]">[[Tên ghi chú]]</code> trong ghi chú để nối chúng lại. Bấm một nút để mở.
          </p>
        </div>
        {graph && (
          <dl className="flex gap-4 text-sm">
            <Stat label="Ghi chú" value={notes.data?.length ?? 0} />
            <Stat label="Liên kết" value={linkCount} />
            <Stat label="Chưa liên kết" value={graph.orphanNoteIds.length} />
          </dl>
        )}
      </header>

      {(loadError || error) && <p className="text-sm text-destructive">{loadError ? `Không tải được dữ liệu: ${loadError.message}` : error}</p>}

      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Lọc đồ thị">
        <button type="button" aria-pressed={subjectId === null} onClick={() => setSubjectId(null)} className={cn(chip, subjectId === null ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>
          Tất cả môn
        </button>
        {activeSubjects.map((s) => (
          <button key={s.id} type="button" aria-pressed={subjectId === s.id} onClick={() => setSubjectId(s.id)} className={cn(chip, 'flex items-center gap-1.5', subjectId === s.id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>
            <span className="size-2 rounded-full" style={{ backgroundColor: s.colorHex }} aria-hidden />
            {s.name}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-border" aria-hidden />
        <Toggle label="Lỗi sai" checked={showMistakes} onChange={setShowMistakes} />
        <Toggle label="Ghi chú chưa viết" checked={showGhosts} onChange={setShowGhosts} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        {visible && positions ? (
          visible.nodes.length > 0 ? (
            <GraphCanvas graph={visible} positions={positions} colorOf={colorOf} onOpen={open} />
          ) : (
            <p className="grid h-80 place-items-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">Chưa có gì để vẽ — hãy tạo ghi chú trong Split Reader.</p>
          )
        ) : (
          <div className="h-[min(68vh,640px)] animate-pulse rounded-lg bg-secondary/60" />
        )}

        <aside className="space-y-4 text-sm">
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Chú giải</h2>
            <ul className="space-y-1.5 text-xs">
              <Legend shape={<span className="size-3 rounded-full border-2 border-background bg-muted-foreground outline outline-1 outline-border" />} text="Môn học (màu riêng)" />
              <Legend shape={<span className="size-2.5 rounded-full bg-muted-foreground" />} text="Ghi chú — càng to càng nhiều liên kết" />
              <Legend shape={<span className="size-2.5 rounded-full border border-dashed border-muted-foreground" />} text="Được nhắc tới nhưng chưa viết" />
              <Legend shape={<span className="size-2 rotate-45 rounded-[1px] bg-destructive" />} text="Lỗi sai (nối theo chương)" />
            </ul>
          </section>

          {graph && graph.orphanNoteIds.length > 0 && (
            <section>
              <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ghi chú chưa liên kết</h2>
              <p className="mb-2 text-xs text-muted-foreground">Thêm [[liên kết]] để chúng không bị quên.</p>
              <ul className="stagger space-y-1">
                {graph.orphanNoteIds.map((id) => (
                  <li key={id}>
                    <button type="button" className="pressable w-full truncate rounded-md px-2 py-1 text-left hover:bg-secondary" onClick={() => void navigate(`/reader?note=${encodeURIComponent(id)}`)}>
                      {noteTitle(id)}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {ghosts.length > 0 && (
            <section>
              <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nên viết tiếp</h2>
              <p className="mb-2 text-xs text-muted-foreground">Đã được nhắc tới nhưng chưa có ghi chú. Bấm để tạo.</p>
              <ul className="stagger space-y-1">
                {ghosts.map((g) => (
                  <li key={g.key}>
                    <button type="button" disabled={create.isPending} className="pressable w-full truncate rounded-md px-2 py-1 text-left italic text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50" onClick={() => createFromGhost(g)}>
                      {g.label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-right">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" aria-pressed={checked} onClick={() => onChange(!checked)} className={cn(chip, checked ? 'border-foreground/30 text-foreground' : 'border-border text-muted-foreground line-through decoration-muted-foreground/60')}>
      {label}
    </button>
  )
}

function Legend({ shape, text }: { shape: React.ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="grid w-4 place-items-center">{shape}</span>
      <span className="text-muted-foreground">{text}</span>
    </li>
  )
}
