/**
 * Knowledge Graph — dựng nút/cạnh từ dữ liệu sẵn có, không lưu thêm gì vào DB.
 *
 * Nút:  môn học · ghi chú · "ghi chú chưa viết" (ghost: [[liên kết]] trỏ tới tiêu đề chưa tồn tại) · lỗi sai.
 * Cạnh: ghi chú -> môn (belongs) · ghi chú <-> ghi chú qua [[wiki-link]] (link) · lỗi sai -> ghi chú/môn (mistake).
 *
 * Liên kết được so khớp theo tiêu đề đã bỏ dấu + chữ thường (normalizeVi), nên [[dinh ly bayes]]
 * vẫn trỏ đúng "Định lý Bayes". Lỗi sai nối với ghi chú khi tag của ghi chú xuất hiện trong chương
 * của lỗi (vd. chương "IPv4 & VLSM" -> ghi chú tag `vlsm`), hoặc khi lỗi có [[liên kết]] trực tiếp.
 */
import { normalizeVi } from '@/lib/search'
import { extractWikiLinks } from '@/lib/wikiLinks'
import type { Mistake, Note, Subject } from '@/types/domain'

export type GraphNodeKind = 'subject' | 'note' | 'ghost' | 'mistake'
export type GraphEdgeKind = 'belongs' | 'link' | 'mistake'

export interface GraphNode {
  /** Khóa duy nhất trong đồ thị, có tiền tố loại: `s:` `n:` `g:` `m:`. */
  key: string
  kind: GraphNodeKind
  label: string
  /** Id thật để điều hướng (ghi chú / lỗi sai / môn); null với ghost. */
  refId: string | null
  subjectId: string | null
  /** Số cạnh — dùng để chỉnh kích thước nút. */
  degree: number
}

export interface GraphEdge {
  source: string
  target: string
  kind: GraphEdgeKind
}

export interface KnowledgeGraph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** Ghi chú không liên kết với ghi chú/lỗi sai nào (chỉ thuộc môn) — gợi ý nên nối thêm. */
  orphanNoteIds: string[]
  ghostCount: number
}

export interface GraphInput {
  subjects: readonly Subject[]
  notes: readonly Note[]
  mistakes: readonly Mistake[]
}

const titleKey = (title: string) => normalizeVi(title).replace(/\s+/g, ' ').trim()
const tokens = (text: string) => new Set(normalizeVi(text).split(/[^a-z0-9-]+/).filter(Boolean))

export function buildKnowledgeGraph({ subjects, notes, mistakes }: GraphInput): KnowledgeGraph {
  const nodes = new Map<string, GraphNode>()
  const edges = new Map<string, GraphEdge>()
  const add = (node: Omit<GraphNode, 'degree'>) => {
    if (!nodes.has(node.key)) nodes.set(node.key, { ...node, degree: 0 })
  }
  const connect = (source: string, target: string, kind: GraphEdgeKind) => {
    if (source === target) return
    // Đồ thị vô hướng: A->B và B->A là một cạnh
    const id = source < target ? `${source}|${target}` : `${target}|${source}`
    if (edges.has(id)) return
    edges.set(id, { source, target, kind })
    const a = nodes.get(source)
    const b = nodes.get(target)
    if (a) a.degree++
    if (b) b.degree++
  }

  const activeSubjects = new Set<string>()
  for (const s of subjects) {
    if (s.isArchived) continue
    activeSubjects.add(s.id)
    add({ key: `s:${s.id}`, kind: 'subject', label: s.name, refId: s.id, subjectId: s.id })
  }

  const byTitle = new Map<string, string>()
  for (const n of notes) {
    add({ key: `n:${n.id}`, kind: 'note', label: n.title, refId: n.id, subjectId: n.subjectId })
    byTitle.set(titleKey(n.title), `n:${n.id}`)
  }
  const resolve = (target: string) => {
    const key = titleKey(target)
    const found = byTitle.get(key)
    if (found) return found
    const ghost = `g:${key}`
    add({ key: ghost, kind: 'ghost', label: target, refId: null, subjectId: null })
    return ghost
  }

  const linked = new Set<string>()
  for (const n of notes) {
    if (n.subjectId && activeSubjects.has(n.subjectId)) connect(`n:${n.id}`, `s:${n.subjectId}`, 'belongs')
    for (const target of n.wikiLinks) {
      const to = resolve(target)
      if (to === `n:${n.id}`) continue
      connect(`n:${n.id}`, to, 'link')
      linked.add(`n:${n.id}`).add(to)
    }
  }

  const noteTags = notes.map((n) => ({ key: `n:${n.id}`, subjectId: n.subjectId, tags: n.tags.map((t) => normalizeVi(t)) }))
  for (const m of mistakes) {
    const key = `m:${m.id}`
    add({ key, kind: 'mistake', label: m.title, refId: m.id, subjectId: m.subjectId })
    let hits = 0
    for (const target of extractWikiLinks(`${m.problemMd}\n${m.correctSolutionMd}`)) {
      const to = resolve(target)
      connect(key, to, 'mistake')
      linked.add(to)
      hits++
    }
    const chapter = tokens(m.chapterTag)
    const whole = normalizeVi(m.chapterTag)
    for (const n of noteTags) {
      if (m.subjectId && n.subjectId && n.subjectId !== m.subjectId) continue
      if (n.tags.some((t) => chapter.has(t) || t === whole)) {
        connect(key, n.key, 'mistake')
        linked.add(n.key)
        hits++
      }
    }
    // Không khớp ghi chú nào: vẫn gắn vào môn để lỗi không trôi nổi một mình
    if (hits === 0 && m.subjectId && activeSubjects.has(m.subjectId)) connect(key, `s:${m.subjectId}`, 'mistake')
  }

  const nodeList = [...nodes.values()]
  return {
    nodes: nodeList,
    edges: [...edges.values()],
    orphanNoteIds: notes.filter((n) => !linked.has(`n:${n.id}`)).map((n) => n.id),
    ghostCount: nodeList.filter((n) => n.kind === 'ghost').length,
  }
}

/** Hàng xóm trực tiếp của mỗi nút — để làm nổi bật khi rê chuột. */
export function adjacency(graph: Pick<KnowledgeGraph, 'edges'>): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>()
  const link = (a: string, b: string) => {
    const set = adj.get(a) ?? new Set<string>()
    set.add(b)
    adj.set(a, set)
  }
  for (const e of graph.edges) {
    link(e.source, e.target)
    link(e.target, e.source)
  }
  return adj
}

export interface GraphFilter {
  /** null = mọi môn. */
  subjectId: string | null
  showMistakes: boolean
  showGhosts: boolean
}

/**
 * Lọc theo môn: giữ nút của môn đó + nút "chưa viết" mà ghi chú của môn trỏ tới.
 * Ghi chú môn khác được giữ nếu liên kết trực tiếp (thấy được liên kết chéo môn — điểm thú vị nhất của đồ thị).
 */
export function filterGraph(graph: KnowledgeGraph, filter: GraphFilter): Pick<KnowledgeGraph, 'nodes' | 'edges'> {
  const kindOk = (n: GraphNode) => (n.kind !== 'mistake' || filter.showMistakes) && (n.kind !== 'ghost' || filter.showGhosts)
  let keep = new Set(graph.nodes.filter(kindOk).map((n) => n.key))
  if (filter.subjectId) {
    const own = new Set(graph.nodes.filter((n) => keep.has(n.key) && n.subjectId === filter.subjectId).map((n) => n.key))
    const withNeighbours = new Set(own)
    for (const e of graph.edges) {
      if (e.kind === 'belongs') continue
      if (own.has(e.source) && keep.has(e.target)) withNeighbours.add(e.target)
      if (own.has(e.target) && keep.has(e.source)) withNeighbours.add(e.source)
    }
    keep = withNeighbours
  }
  return {
    nodes: graph.nodes.filter((n) => keep.has(n.key)),
    edges: graph.edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
  }
}
