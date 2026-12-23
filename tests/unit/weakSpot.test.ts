import { describe, expect, it } from 'vitest'
import { weakestSpot } from '@/features/analytics/lib/weakSpot'
import type { SubjectReadiness } from '@/features/analytics/useAnalytics'

const item = (name: string, coverage: number, exam: number | null, stability: number | null) =>
  ({ subject: { id: name, name, code: name }, readiness: { parts: { coverage, exam, stability } } }) as unknown as SubjectReadiness

describe('Chỗ hổng nhất trong bảng điểm', () => {
  it('chọn ô thấp nhất; bỏ qua thành phần thiếu dữ liệu', () => {
    const spot = weakestSpot([item('Mạng', 0.6, 0.7, 0.3), item('Toán', 0.5, null, 0.4), item('Anh', 0.4, 0.2, 0.9)])
    expect(spot).toEqual({ subjectName: 'Anh', part: 'exam', value: 0.2 })
  })

  it('không có môn nào -> null', () => {
    expect(weakestSpot([])).toBeNull()
  })
})
