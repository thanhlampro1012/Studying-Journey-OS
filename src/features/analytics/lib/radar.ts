/**
 * Hình học cho biểu đồ mạng nhện (Weakness Radar) — hàm thuần, test được.
 * Trục i nằm ở góc -90° + i·360°/n (trục đầu tiên hướng thẳng lên, đi theo chiều kim đồng hồ).
 */
import type { ReadinessPart } from '@/lib/readiness'
import type { SubjectReadiness } from '../useAnalytics'

export interface Point {
  x: number
  y: number
}

/** Điểm trên trục `i`/`n` ở khoảng cách `r` từ tâm (cx, cy). */
export function polar(i: number, n: number, r: number, cx: number, cy: number): Point {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) }
}

/** Đa giác cho dãy giá trị 0..1 (giá trị ngoài khoảng bị kẹp lại) -> chuỗi "x,y x,y ..." cho <polygon>. */
export function radarPolygon(values: readonly number[], radius: number, cx: number, cy: number): string {
  return values
    .map((v, i) => {
      const p = polar(i, values.length, Math.min(1, Math.max(0, v)) * radius, cx, cy)
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
    })
    .join(' ')
}

export const RADAR_SERIES: readonly { part: ReadinessPart; label: string }[] = [
  { part: 'coverage', label: 'Độ phủ chương' },
  { part: 'exam', label: 'Thi thử' },
  { part: 'stability', label: 'Trí nhớ SM-2' },
]

export interface WeakSpot {
  subjectName: string
  part: ReadinessPart
  value: number
}

/**
 * Ô yếu nhất trên toàn bản đồ (môn × thành phần). Thành phần chưa có dữ liệu tính là 0 —
 * "chưa thi thử lần nào" chính là một lỗ hổng cần lấp. Hòa thì giữ thứ tự môn đầu vào.
 */
export function weakestSpot(items: readonly SubjectReadiness[]): WeakSpot | null {
  let best: WeakSpot | null = null
  for (const { subject, readiness } of items) {
    for (const { part } of RADAR_SERIES) {
      const value = readiness.parts[part] ?? 0
      if (!best || value < best.value) best = { subjectName: subject.name, part, value }
    }
  }
  return best
}
