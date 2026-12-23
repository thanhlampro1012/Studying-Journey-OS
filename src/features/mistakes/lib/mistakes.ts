/**
 * Logic thuần của Sổ lỗi sai: nhãn nguyên nhân gốc, thống kê, lọc, chuyển lỗi -> thẻ SM-2.
 *
 * TẠI SAO phân loại nguyên nhân gốc: "sai" không phải một loại. Hổng lý thuyết cần học lại,
 * đọc nhầm đề cần đổi thói quen làm bài, TLE cần đổi thuật toán. Đếm theo nguyên nhân cho thấy
 * điểm yếu THẬT để sửa đúng chỗ, thay vì làm thêm đề một cách mù quáng.
 */
import { rankItems } from '@/lib/search'
import type { NewReviewCard } from '@/types/cards'
import type { Mistake, RootCause } from '@/types/domain'

export const ROOT_CAUSES: ReadonlyArray<{ value: RootCause; label: string; tip: string }> = [
  { value: 'concept_gap', label: 'Hổng lý thuyết', tip: 'Đọc lại phần lý thuyết, tự giải thích bằng lời của mình.' },
  { value: 'misread', label: 'Đọc nhầm đề', tip: 'Gạch chân dữ kiện và yêu cầu trước khi làm.' },
  { value: 'edge_case', label: 'Sót trường hợp', tip: 'Thử n = 0, 1, max, số âm, mảng rỗng trước khi nộp.' },
  { value: 'formula_error', label: 'Nhầm công thức', tip: 'Viết công thức ra giấy nháp, kiểm tra đơn vị.' },
  { value: 'time_pressure', label: 'Không kịp giờ', tip: 'Luyện đề có bấm giờ, câu khó để lại sau.' },
  { value: 'complexity_tle', label: 'Chạy quá giờ', tip: 'Ước lượng số phép tính trước khi viết code, một giây chạy được cỡ 10^8 phép.' },
]

export const rootCauseLabel = (c: RootCause): string => ROOT_CAUSES.find((r) => r.value === c)?.label ?? c

export interface MistakeSummary {
  open: number
  mastered: number
  /** Chỉ đếm lỗi CHƯA khắc phục — đó mới là điểm yếu hiện tại. */
  byCause: Record<RootCause, number>
  /** Nguyên nhân phổ biến nhất trong lỗi chưa khắc phục (null nếu không còn lỗi). */
  topCause: RootCause | null
}

export function summarizeMistakes(list: Mistake[]): MistakeSummary {
  const byCause = Object.fromEntries(ROOT_CAUSES.map((r) => [r.value, 0])) as Record<RootCause, number>
  let open = 0
  for (const m of list) {
    if (m.mastered) continue
    open++
    byCause[m.rootCause]++
  }
  let topCause: RootCause | null = null
  for (const r of ROOT_CAUSES) if (byCause[r.value] > 0 && (topCause === null || byCause[r.value] > byCause[topCause])) topCause = r.value
  return { open, mastered: list.length - open, byCause, topCause }
}

export interface MistakeFilter {
  subjectId: string | null
  cause: RootCause | null
  showMastered: boolean
  query: string
}

export function filterMistakes(list: Mistake[], f: MistakeFilter): Mistake[] {
  const filtered = list.filter(
    (m) => (f.showMastered || !m.mastered) && (!f.subjectId || m.subjectId === f.subjectId) && (!f.cause || m.rootCause === f.cause),
  )
  return rankItems(filtered, f.query, (m) => [m.title, m.chapterTag, m.problemMd, m.correctSolutionMd])
}

/** Lỗi sai -> thẻ ôn: mặt trước là tình huống, mặt sau là cách đúng + cảnh báo cách sai. */
export function mistakeToCard(m: Mistake): NewReviewCard {
  const warn = m.wrongApproachMd ? `\n\n> **Tránh:** ${m.wrongApproachMd.replace(/\n/g, '\n> ')}` : ''
  return {
    subjectId: m.subjectId,
    sourceType: 'mistake',
    sourceRefId: m.id,
    frontMd: `**${m.title}**\n\n${m.problemMd}`,
    backMd: `${m.correctSolutionMd}${warn}`,
  }
}
