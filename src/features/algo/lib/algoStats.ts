/** Thống kê, lọc và chuyển bài thuật toán thành thẻ ôn. Hàm thuần. */
import { rankItems } from '@/lib/search'
import type { NewReviewCard } from '@/types/cards'
import type { AlgoPlatform, AlgoProblem, AlgoStatus } from '@/types/domain'

export const ALGO_STATUSES: readonly { value: AlgoStatus; label: string }[] = [
  { value: 'todo', label: 'Chưa làm' },
  { value: 'attempted', label: 'Đang làm' },
  { value: 'needs_review', label: 'Cần ôn lại' },
  { value: 'solved', label: 'Đã AC' },
]

export const ALGO_PLATFORMS: readonly { value: AlgoPlatform; label: string }[] = [
  { value: 'codeforces', label: 'Codeforces' },
  { value: 'leetcode', label: 'LeetCode' },
  { value: 'atcoder', label: 'AtCoder' },
  { value: 'spoj', label: 'SPOJ' },
  { value: 'kattis', label: 'Kattis' },
  { value: 'custom', label: 'Khác' },
]

export const statusLabel = (s: AlgoStatus) => ALGO_STATUSES.find((x) => x.value === s)?.label ?? s
export const platformLabel = (p: AlgoPlatform) => ALGO_PLATFORMS.find((x) => x.value === p)?.label ?? p

/** Độ rộng mỗi cột rating (theo bậc độ khó của Codeforces). */
export const RATING_BUCKET = 200

export interface TagStat {
  tag: string
  total: number
  solved: number
}

export interface AlgoSummary {
  total: number
  byStatus: Record<AlgoStatus, number>
  /** Tag phổ biến nhất trước; tối đa `topTags`. */
  tags: TagStat[]
  /** Số bài ĐÃ AC theo khoảng rating [from, from + RATING_BUCKET), liên tục từ thấp nhất tới cao nhất (khoảng trống = 0). */
  ratingBuckets: { from: number; solved: number }[]
  /** Trung bình rating bài đã AC (bỏ bài không có rating); null nếu chưa có. */
  avgSolvedRating: number | null
  maxSolvedRating: number | null
}

const isSolved = (p: AlgoProblem) => p.status === 'solved' || p.status === 'needs_review'

export function summarizeAlgo(list: readonly AlgoProblem[], topTags = 8): AlgoSummary {
  const byStatus: Record<AlgoStatus, number> = { todo: 0, attempted: 0, needs_review: 0, solved: 0 }
  const tagMap = new Map<string, TagStat>()
  const buckets = new Map<number, number>()
  const solvedRatings: number[] = []

  for (const p of list) {
    byStatus[p.status]++
    const solved = isSolved(p)
    for (const tag of p.tags) {
      const stat = tagMap.get(tag) ?? { tag, total: 0, solved: 0 }
      stat.total++
      if (solved) stat.solved++
      tagMap.set(tag, stat)
    }
    if (solved && p.rating !== null) {
      solvedRatings.push(p.rating)
      const from = Math.floor(p.rating / RATING_BUCKET) * RATING_BUCKET
      buckets.set(from, (buckets.get(from) ?? 0) + 1)
    }
  }

  return {
    total: list.length,
    byStatus,
    tags: [...tagMap.values()].sort((a, b) => b.total - a.total || b.solved - a.solved || a.tag.localeCompare(b.tag)).slice(0, topTags),
    ratingBuckets: contiguousBuckets(buckets),
    avgSolvedRating: solvedRatings.length ? Math.round(solvedRatings.reduce((s, r) => s + r, 0) / solvedRatings.length) : null,
    maxSolvedRating: solvedRatings.length ? Math.max(...solvedRatings) : null,
  }
}

/** Điền khoảng rating không có bài bằng 0 để trục x không bị "co" lại gây hiểu nhầm. */
function contiguousBuckets(buckets: Map<number, number>): { from: number; solved: number }[] {
  if (buckets.size === 0) return []
  const keys = [...buckets.keys()]
  const result: { from: number; solved: number }[] = []
  for (let from = Math.min(...keys); from <= Math.max(...keys); from += RATING_BUCKET) result.push({ from, solved: buckets.get(from) ?? 0 })
  return result
}

export interface AlgoFilter {
  status: AlgoStatus | null
  tag: string | null
  query: string
}

export function filterAlgo(list: readonly AlgoProblem[], f: AlgoFilter): AlgoProblem[] {
  const filtered = list.filter((p) => (!f.status || p.status === f.status) && (!f.tag || p.tags.includes(f.tag)))
  return rankItems(filtered, f.query, (p) => [p.title, p.externalId ?? '', p.tags.join(' '), p.notesMd ?? ''])
}

/** Bài nên giải lại: cần ôn lại, hoặc AC sau nhiều lần sai. Nhiều lần sai nhất trước. */
export function retryCandidates(list: readonly AlgoProblem[], limit = 5): AlgoProblem[] {
  return list
    .filter((p) => p.status === 'needs_review' || (p.status === 'solved' && p.wrongAttempts >= 2))
    .sort((a, b) => b.wrongAttempts - a.wrongAttempts || (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, limit)
}

/**
 * Bài nên giải tiếp, xếp theo việc cần làm trước: bài hay vấp, rồi bài đang bỏ dở, rồi bài chưa làm
 * (gần sức nhất trước: khó hơn mức trung bình đã giải khoảng 100).
 */
export function nextProblems(list: readonly AlgoProblem[]): AlgoProblem[] {
  const target = (summarizeAlgo(list).avgSolvedRating ?? 800) + 100
  const reach = (p: AlgoProblem) => (p.rating === null ? Number.MAX_SAFE_INTEGER : Math.abs(p.rating - target))
  const byReach = (a: AlgoProblem, b: AlgoProblem) => reach(a) - reach(b)
  return [
    ...retryCandidates(list, list.length),
    ...list.filter((p) => p.status === 'attempted').sort(byReach),
    ...list.filter((p) => p.status === 'todo').sort(byReach),
  ]
}

/** Vì sao chọn bài này, nói một câu. */
export function whyNext(p: AlgoProblem): string {
  const wrong = p.wrongAttempts ? `sai ${p.wrongAttempts} lần` : ''
  if (p.status === 'todo') return 'Chưa làm lần nào.'
  if (p.status === 'attempted') return wrong ? `Đang làm dở, đã ${wrong}.` : 'Đang làm dở.'
  return wrong ? `Lần trước ${wrong} mới qua. Giải lại xem còn nhớ không.` : 'Đã đánh dấu cần ôn lại.'
}

/** Bọc code thành fenced block Markdown (dùng cho lời giải đã lưu và thẻ ôn). */
export const codeFence = (code: string) => {
  // Fence đủ dài để không bị đóng sớm nếu snippet chứa ```
  const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map((m) => m[0].length))
  const ticks = '`'.repeat(longest + 1)
  return `${ticks}cpp\n${code}\n${ticks}`
}

/**
 * Bài -> thẻ "giải lại": mặt trước là đề (link + tag), mặt sau là hướng giải đã lưu.
 * Không gắn môn học (thuật toán là kỹ năng xuyên suốt).
 */
export function algoToCard(p: AlgoProblem): NewReviewCard {
  const meta = [p.externalId, p.rating ? `rating ${p.rating}` : null, p.tags.length ? p.tags.join(', ') : null].filter(Boolean).join(', ')
  const link = p.url ? `\n\n[Mở đề bài](${p.url})` : ''
  const complexity = [p.timeComplexity && `Thời gian: \`${p.timeComplexity}\``, p.spaceComplexity && `Bộ nhớ: \`${p.spaceComplexity}\``]
    .filter(Boolean)
    .join(', ')
  const back = [p.notesMd, complexity, p.snippetCode ? codeFence(p.snippetCode) : null].filter(Boolean).join('\n\n')
  return {
    subjectId: null,
    sourceType: 'algo_problem',
    sourceRefId: p.id,
    frontMd: `**Giải lại: ${p.title}**${meta ? `\n\n${meta}` : ''}${link}\n\nNhắc lại ý tưởng chính và độ phức tạp trước khi lật thẻ.`.slice(0, 5_000),
    backMd: (back || 'Chưa lưu lời giải. Mở đề, tự giải lại rồi chép lời giải vào bài này.').slice(0, 10_000),
  }
}
