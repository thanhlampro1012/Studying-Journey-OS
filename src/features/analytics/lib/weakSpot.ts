/** Tìm chỗ hổng nhất trong bảng điểm: môn nào, mặt nào. Hàm thuần. */
import type { ReadinessPart } from '@/lib/readiness'
import type { SubjectReadiness } from '../useAnalytics'

export const PARTS: readonly ReadinessPart[] = ['coverage', 'exam', 'stability']

export interface WeakSpot {
  subjectName: string
  part: ReadinessPart
  value: number
}

/**
 * Ô yếu nhất trong bảng (môn và mặt). Chỉ so sánh thành phần có dữ liệu. Hòa thì giữ thứ tự môn đầu vào.
 */
export function weakestSpot(items: readonly SubjectReadiness[]): WeakSpot | null {
  let best: WeakSpot | null = null
  for (const { subject, readiness } of items) {
    for (const part of PARTS) {
      const value = readiness.parts[part]
      if (value === null) continue
      if (!best || value < best.value) best = { subjectName: subject.name, part, value }
    }
  }
  return best
}
