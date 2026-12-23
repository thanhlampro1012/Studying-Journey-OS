import { describe, expect, it } from 'vitest'
import { NewReviewCardSchema } from '@/types/cards'
import { algoToCard, codeFence, filterAlgo, nextProblems, retryCandidates, summarizeAlgo, whyNext } from '@/features/algo/lib/algoStats'
import { AlgoProblemSchema, type AlgoProblem } from '@/types/domain'

let n = 0
const p = (over: Partial<AlgoProblem> = {}): AlgoProblem =>
  AlgoProblemSchema.parse({
    id: `p${++n}`, platform: 'codeforces', externalId: `CF-${n}A`, title: `Bài ${n}`, url: null, rating: null, status: 'todo', tags: [],
    timeComplexity: null, spaceComplexity: null, snippetCode: null, notesMd: null, wrongAttempts: 0, solvedAt: null,
    createdAt: '2027-01-01T00:00:00.000Z', ...over,
  })

describe('summarizeAlgo', () => {
  const list = [
    p({ status: 'solved', rating: 800, tags: ['math'] }),
    p({ status: 'solved', rating: 1150, tags: ['dp', 'math'] }),
    p({ status: 'needs_review', rating: 1199, tags: ['dp'] }),
    p({ status: 'attempted', rating: 1900, tags: ['graphs'] }),
    p({ status: 'todo', tags: ['dp'] }),
  ]
  const s = summarizeAlgo(list)

  it('đếm theo trạng thái', () => {
    expect(s.byStatus).toEqual({ todo: 1, attempted: 1, needs_review: 1, solved: 2 })
    expect(s.total).toBe(5)
  })

  it('rating: chỉ tính bài đã AC (kể cả "cần ôn lại"), gom theo bậc 200', () => {
    expect(s.ratingBuckets).toEqual([
      { from: 800, solved: 1 },
      { from: 1000, solved: 2 },
    ])
    expect(s.avgSolvedRating).toBe(Math.round((800 + 1150 + 1199) / 3))
    expect(s.maxSolvedRating).toBe(1199)
  })

  it('khoảng rating trống ở giữa được điền 0 (trục x liên tục)', () => {
    const gaps = summarizeAlgo([p({ status: 'solved', rating: 800 }), p({ status: 'solved', rating: 1450 })])
    expect(gaps.ratingBuckets.map((b) => [b.from, b.solved])).toEqual([[800, 1], [1000, 0], [1200, 0], [1400, 1]])
  })

  it('tag phổ biến nhất trước, kèm số bài đã AC', () => {
    expect(s.tags[0]).toEqual({ tag: 'dp', total: 3, solved: 2 })
    expect(summarizeAlgo([]).avgSolvedRating).toBeNull()
  })
})

describe('filterAlgo & retryCandidates', () => {
  const list = [
    p({ title: 'Dijkstra?', tags: ['graphs'], status: 'solved', wrongAttempts: 4 }),
    p({ title: 'Boredom', tags: ['dp'], status: 'needs_review', wrongAttempts: 2 }),
    p({ title: 'Watermelon', tags: ['math'], status: 'solved', wrongAttempts: 1 }),
  ]

  it('lọc theo trạng thái, tag, từ khóa', () => {
    expect(filterAlgo(list, { status: 'solved', tag: null, query: '' }).map((x) => x.title)).toEqual(['Dijkstra?', 'Watermelon'])
    expect(filterAlgo(list, { status: null, tag: 'dp', query: '' }).map((x) => x.title)).toEqual(['Boredom'])
    expect(filterAlgo(list, { status: null, tag: null, query: 'dijk' }).map((x) => x.title)).toEqual(['Dijkstra?'])
  })

  it('gợi ý giải lại: cần ôn lại hoặc AC sau ≥ 2 lần sai, sai nhiều nhất trước', () => {
    expect(retryCandidates(list).map((x) => x.title)).toEqual(['Dijkstra?', 'Boredom'])
  })
})

describe('nextProblems', () => {
  it('bài hay vấp trước, rồi bài dở dang, rồi bài mới vừa sức', () => {
    const list = [
      p({ title: 'Quá khó', status: 'todo', rating: 2600 }),
      p({ title: 'Vừa sức', status: 'todo', rating: 1300 }),
      p({ title: 'Dở dang', status: 'attempted', rating: 1500 }),
      p({ title: 'Đã chắc', status: 'solved', rating: 1200, wrongAttempts: 0 }),
      p({ title: 'Hay vấp', status: 'needs_review', rating: 1200, wrongAttempts: 3 }),
    ]
    expect(nextProblems(list).map((x) => x.title)).toEqual(['Hay vấp', 'Dở dang', 'Vừa sức', 'Quá khó'])
    expect(nextProblems([])).toEqual([])
  })
  it('nói rõ vì sao chọn bài', () => {
    expect(whyNext(p({ status: 'needs_review', wrongAttempts: 3 }))).toContain('sai 3 lần')
    expect(whyNext(p({ status: 'todo' }))).toBe('Chưa làm lần nào.')
  })
})

describe('algoToCard', () => {
  it('tạo thẻ hợp lệ gắn nguồn algo_problem, mặt sau có snippet', () => {
    const card = algoToCard(p({ title: 'Boredom', url: 'https://codeforces.com/contest/455/problem/A', rating: 1500, snippetCode: 'dp[x] = 1;', timeComplexity: 'O(n)' }))
    expect(NewReviewCardSchema.safeParse(card).success).toBe(true)
    expect(card).toMatchObject({ sourceType: 'algo_problem', subjectId: null })
    expect(card.frontMd).toContain('[Mở đề bài](https://codeforces.com/contest/455/problem/A)')
    expect(card.backMd).toContain('```cpp\ndp[x] = 1;\n```')
  })

  it('bài chưa có lời giải vẫn tạo được thẻ', () => {
    expect(NewReviewCardSchema.safeParse(algoToCard(p())).success).toBe(true)
  })

  it('fence dài hơn chuỗi backtick trong snippet để không bị đóng sớm', () => {
    expect(codeFence('s = "````"')).toMatch(/^`{5}cpp\n/)
  })
})
