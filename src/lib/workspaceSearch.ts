/**
 * Tìm kiếm toàn workspace phía client: Guest Mode, và Cloud Mode khi mất mạng.
 * Quy tắc giống RPC `search_workspace` (database/004) để hai chế độ cho kết quả tương tự:
 * - khớp tiêu đề (không dấu, viết tắt) điểm cao nhất;
 * - khớp thân bài (ghi chú, lỗi sai, mặt sau thẻ) điểm thấp hơn và kèm đoạn trích.
 */
import type { Mistake, Note, Subject } from '@/types/domain'
import type { ReviewCard } from '@/types/cards'
import { SEARCH_MAX_RESULTS, type SearchHit } from '@/types/search'
import { findSnippet, matchScore, normalizeVi } from './search'

export const MIN_SEARCH_QUERY = 2
/** Khớp thân bài luôn xếp dưới khớp tiêu đề (matchScore khớp tiêu đề >= 20). */
const BODY_SCORE = 12

export interface SearchCorpus {
  notes: Note[]
  mistakes: Mistake[]
  cards: ReviewCard[]
  subjects: Subject[]
}

const CARD_TITLE_MAX = 160

/** "  Mặt  trước\n dài " -> "Mặt trước dài" (thẻ không có tiêu đề riêng, dùng mặt trước). */
export function cardTitle(frontMd: string): string {
  const flat = frontMd.replace(/\s+/g, ' ').trim()
  return flat.length > CARD_TITLE_MAX ? `${flat.slice(0, CARD_TITLE_MAX - 1)}…` : flat
}

function score(query: string, titles: string[], body: string): { score: number; excerpt: string | null } {
  const titleScore = Math.max(0, ...titles.map((t) => matchScore(query, t)))
  const excerpt = findSnippet(query, body)
  if (titleScore > 0) return { score: titleScore, excerpt }
  return excerpt ? { score: BODY_SCORE, excerpt } : { score: 0, excerpt: null }
}

export function searchCorpus(query: string, corpus: SearchCorpus, limit = SEARCH_MAX_RESULTS): SearchHit[] {
  if (normalizeVi(query).length < MIN_SEARCH_QUERY) return []
  const hits: SearchHit[] = []
  const push = (hit: Omit<SearchHit, 'score' | 'excerpt'>, r: { score: number; excerpt: string | null }) => {
    if (r.score > 0) hits.push({ ...hit, ...r })
  }

  for (const n of corpus.notes) {
    push({ kind: 'note', id: n.id, title: n.title, subjectId: n.subjectId }, score(query, [n.title, ...n.tags], n.contentMd))
  }
  for (const m of corpus.mistakes) {
    const body = [m.problemMd, m.wrongApproachMd ?? '', m.correctSolutionMd].join(' ')
    push({ kind: 'mistake', id: m.id, title: m.title, subjectId: m.subjectId }, score(query, [m.title, m.chapterTag], body))
  }
  for (const c of corpus.cards) {
    const title = cardTitle(c.frontMd)
    // Mặt trước dài như một đoạn văn: chỉ tính "khớp tiêu đề" khi mọi từ có trong đó, không dùng viết tắt
    const front = findSnippet(query, c.frontMd) ? matchScore(query, c.frontMd) : 0
    const back = findSnippet(query, c.backMd)
    if (front > 0) push({ kind: 'card', id: c.id, title, subjectId: c.subjectId }, { score: front, excerpt: back })
    else if (back) push({ kind: 'card', id: c.id, title, subjectId: c.subjectId }, { score: BODY_SCORE, excerpt: back })
  }
  for (const s of corpus.subjects) {
    if (s.isArchived) continue
    push({ kind: 'subject', id: s.id, title: s.name, subjectId: s.id }, { score: matchScore(query, s.name), excerpt: null })
  }

  // Sắp ổn định: điểm giảm dần, bằng điểm giữ thứ tự gốc (danh sách gốc đã "mới nhất trước")
  return hits
    .map((hit, index) => ({ hit, index }))
    .sort((a, b) => b.hit.score - a.hit.score || a.index - b.index)
    .slice(0, limit)
    .map((x) => x.hit)
}
