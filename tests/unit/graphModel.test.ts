import { describe, expect, it } from 'vitest'
import { adjacency, buildKnowledgeGraph, filterGraph } from '@/features/graph/lib/graphModel'
import type { Mistake, Note, Subject } from '@/types/domain'

const subject = (id: string, extra: Partial<Subject> = {}): Subject => ({
  id,
  code: null,
  name: id.toUpperCase(),
  colorHex: '#336699',
  examDate: null,
  targetChapters: 5,
  completedChapters: 0,
  xp: 0,
  isArchived: false,
  ...extra,
})
const note = (id: string, title: string, subjectId: string | null, wikiLinks: string[] = [], tags: string[] = []): Note => ({
  id,
  subjectId,
  title,
  contentMd: '',
  wikiLinks,
  tags,
  updatedAt: '2026-12-01T00:00:00Z',
})
const mistake = (id: string, subjectId: string | null, chapterTag: string, problemMd = ''): Mistake => ({
  id,
  subjectId,
  sourceAttemptId: null,
  chapterTag,
  title: `Lỗi ${id}`,
  problemMd,
  wrongApproachMd: null,
  correctSolutionMd: '',
  rootCause: 'concept_gap',
  mastered: false,
  createdAt: '2026-12-01T00:00:00Z',
})

describe('buildKnowledgeGraph', () => {
  it('nối ghi chú qua [[liên kết]] không phân biệt dấu/hoa thường, ghi chú -> môn, và tạo nút "chưa viết"', () => {
    const g = buildKnowledgeGraph({
      subjects: [subject('net')],
      notes: [note('a', 'Định lý Bayes', 'net', ['dinh LY bayes', 'Xác suất']), note('b', 'Khác', 'net', ['Định lý Bayes'])],
      mistakes: [],
    })
    const kinds = g.edges.map((e) => `${e.kind}:${e.source}>${e.target}`)
    expect(kinds).toContain('belongs:n:a>s:net')
    expect(kinds).toContain('link:n:b>n:a')
    expect(g.edges.filter((e) => e.kind === 'link')).toHaveLength(2) // a->ghost, b->a (a->a là tự liên kết, bỏ)
    expect(g.ghostCount).toBe(1)
    expect(g.nodes.find((n) => n.kind === 'ghost')?.label).toBe('Xác suất')
  })

  it('cạnh vô hướng không bị nhân đôi khi hai ghi chú trỏ nhau; degree đếm đúng', () => {
    const g = buildKnowledgeGraph({ subjects: [], notes: [note('a', 'A', null, ['B']), note('b', 'B', null, ['A'])], mistakes: [] })
    expect(g.edges).toHaveLength(1)
    expect(g.nodes.map((n) => n.degree)).toEqual([1, 1])
  })

  it('lỗi sai nối với ghi chú cùng môn có tag nằm trong chương; không khớp thì nối vào môn', () => {
    const g = buildKnowledgeGraph({
      subjects: [subject('net'), subject('dsa')],
      notes: [note('v', 'VLSM', 'net', [], ['vlsm']), note('g', 'Graph', 'dsa', [], ['vlsm'])],
      mistakes: [mistake('m1', 'net', 'Chương 4: IPv4 & VLSM'), mistake('m2', 'net', 'Chương 9')],
    })
    const from = (k: string) => g.edges.filter((e) => e.source === k).map((e) => e.target)
    expect(from('m:m1')).toEqual(['n:v']) // không nối sang ghi chú môn khác dù trùng tag
    expect(from('m:m2')).toEqual(['s:net'])
  })

  it('lỗi sai có [[liên kết]] trong đề bài nối thẳng tới ghi chú đó', () => {
    const g = buildKnowledgeGraph({ subjects: [], notes: [note('d', 'Dijkstra', null)], mistakes: [mistake('m', null, 'x', 'Xem [[Dijkstra]]')] })
    expect(g.edges).toEqual([{ source: 'm:m', target: 'n:d', kind: 'mistake' }])
    expect(g.orphanNoteIds).toEqual([])
  })

  it('ghi chú mồ côi = không liên kết với ghi chú hay lỗi sai nào; môn lưu trữ bị bỏ', () => {
    const g = buildKnowledgeGraph({
      subjects: [subject('old', { isArchived: true })],
      notes: [note('a', 'A', 'old', ['B']), note('b', 'B', null), note('c', 'C', 'old')],
      mistakes: [],
    })
    expect(g.orphanNoteIds).toEqual(['c'])
    expect(g.nodes.some((n) => n.kind === 'subject')).toBe(false)
    expect(adjacency(g).get('n:b')).toEqual(new Set(['n:a']))
  })
})

describe('filterGraph', () => {
  const g = buildKnowledgeGraph({
    subjects: [subject('net'), subject('dsa')],
    notes: [note('a', 'A', 'net', ['B', 'Chưa có']), note('b', 'B', 'dsa'), note('c', 'C', 'dsa')],
    mistakes: [mistake('m', 'net', 'x')],
  })

  it('lọc theo môn giữ hàng xóm liên kết chéo môn, bỏ ghi chú không liên quan', () => {
    const v = filterGraph(g, { subjectId: 'net', showMistakes: true, showGhosts: true })
    expect(v.nodes.map((n) => n.key).sort()).toEqual(['g:chua co', 'm:m', 'n:a', 'n:b', 's:net'])
    const keys = new Set(v.nodes.map((n) => n.key))
    expect(v.edges.every((e) => keys.has(e.source) && keys.has(e.target))).toBe(true)
  })

  it('tắt lỗi sai / ghi chú chưa viết', () => {
    const v = filterGraph(g, { subjectId: null, showMistakes: false, showGhosts: false })
    expect(v.nodes.some((n) => n.kind === 'mistake' || n.kind === 'ghost')).toBe(false)
  })
})
