import { describe, expect, it } from 'vitest'
import { polar, radarPolygon, weakestSpot } from '@/features/analytics/lib/radar'
import type { SubjectReadiness } from '@/features/analytics/useAnalytics'

const item = (name: string, coverage: number, exam: number | null, stability: number | null) =>
  ({ subject: { id: name, name, code: name }, readiness: { parts: { coverage, exam, stability } } }) as unknown as SubjectReadiness

describe('Weakness Radar — hình học', () => {
  it('trục đầu hướng thẳng lên, các trục đi theo chiều kim đồng hồ', () => {
    const top = polar(0, 4, 10, 50, 50)
    expect(top.x).toBeCloseTo(50)
    expect(top.y).toBeCloseTo(40)
    const right = polar(1, 4, 10, 50, 50)
    expect(right.x).toBeCloseTo(60)
    expect(right.y).toBeCloseTo(50)
  })

  it('đa giác kẹp giá trị vào 0..1 và có đúng n đỉnh', () => {
    const pts = radarPolygon([1, 2, -1, 0.5], 10, 0, 0).split(' ')
    expect(pts).toHaveLength(4)
    expect(pts[0]).toBe('0.0,-10.0') // 1 -> đúng bán kính
    expect(pts[1]).toBe('10.0,0.0') // 2 bị kẹp về 1
    expect(pts[2]).toBe('0.0,0.0') // -1 bị kẹp về 0 (tâm)
  })
})

describe('Weakness Radar — lỗ hổng lớn nhất', () => {
  it('chọn ô (môn × thành phần) thấp nhất; bỏ qua thành phần thiếu dữ liệu', () => {
    const spot = weakestSpot([item('Mạng', 0.6, 0.7, 0.3), item('Toán', 0.5, null, 0.4), item('Anh', 0.4, 0.2, 0.9)])
    expect(spot).toEqual({ subjectName: 'Anh', part: 'exam', value: 0.2 })
  })

  it('không có môn nào -> null', () => {
    expect(weakestSpot([])).toBeNull()
  })
})
