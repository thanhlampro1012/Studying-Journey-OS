/**
 * Bảng nháp (Scratchpad) — mô hình dữ liệu + hình học, thuần và test được.
 *
 * Nét vẽ lưu dạng VECTOR (danh sách điểm) thay vì ảnh bitmap:
 * - hoàn tác / tẩy theo từng nét;
 * - lưu localStorage chỉ vài KB (validate Zod khi đọc lại);
 * - màu lưu theo VAI TRÒ (`ink`, `accent`...) nên đổi Sáng/Tối là nét tự đổi màu cho hợp nền.
 */
import { z } from 'zod'

export const SCRATCHPAD_STORAGE_KEY = 'studyos:scratchpad'
export const MAX_STROKES = 400
export const MAX_POINTS_PER_STROKE = 2000

export const InkSchema = z.enum(['ink', 'accent', 'danger', 'success'])
export type Ink = z.infer<typeof InkSchema>
export const ShapeSchema = z.enum(['pen', 'line', 'arrow', 'node'])
export type Shape = z.infer<typeof ShapeSchema>
export type Tool = Shape | 'eraser'

const PointSchema = z.tuple([z.number().finite(), z.number().finite()])
export type Point = z.infer<typeof PointSchema>

export const StrokeSchema = z.object({
  id: z.string().min(1),
  shape: ShapeSchema,
  ink: InkSchema,
  width: z.number().min(0.5).max(24),
  /** pen: mọi điểm; line/arrow: [đầu, cuối]; node: [tâm, điểm trên viền]. */
  points: z.array(PointSchema).min(1).max(MAX_POINTS_PER_STROKE),
})
export type Stroke = z.infer<typeof StrokeSchema>

export const SketchSchema = z.object({ version: z.literal(1), strokes: z.array(StrokeSchema).max(MAX_STROKES) })

export function parseSketch(raw: string | null): Stroke[] {
  if (!raw) return []
  try {
    const parsed = SketchSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data.strokes : []
  } catch {
    return []
  }
}

export const serializeSketch = (strokes: readonly Stroke[]) => JSON.stringify({ version: 1, strokes })

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Khoảng cách từ p tới đoạn thẳng ab. */
export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return dist(p, a)
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2))
  return dist(p, [a[0] + t * dx, a[1] + t * dy])
}

/** Bán kính của nút (shape 'node'). */
export const nodeRadius = (s: Pick<Stroke, 'points'>) => (s.points.length < 2 ? 0 : dist(s.points[0] as Point, s.points[1] as Point))

/** Con trỏ tẩy (bán kính `tol`) có chạm nét này không. */
export function hitStroke(s: Stroke, p: Point, tol: number): boolean {
  const reach = tol + s.width / 2
  if (s.shape === 'node') return Math.abs(dist(p, s.points[0] as Point) - nodeRadius(s)) <= reach
  if (s.points.length === 1) return dist(p, s.points[0] as Point) <= reach
  for (let i = 1; i < s.points.length; i++) {
    if (distToSegment(p, s.points[i - 1] as Point, s.points[i] as Point) <= reach) return true
  }
  return false
}

/** Xóa mọi nét bị chạm. Trả về CHÍNH mảng cũ nếu không xóa gì (để khỏi ghi lịch sử hoàn tác thừa). */
export function eraseAt(strokes: Stroke[], p: Point, tol: number): Stroke[] {
  const kept = strokes.filter((s) => !hitStroke(s, p, tol))
  return kept.length === strokes.length ? strokes : kept
}

/**
 * Các điểm cách đều trên đoạn a -> b (không gồm a, gồm b), bước <= `step`.
 * Dùng cho cục tẩy: chuột di nhanh nhảy cóc vài chục px giữa 2 sự kiện -> phải xét cả đoạn đã quét qua.
 */
export function samplesBetween(a: Point, b: Point, step: number): Point[] {
  const n = Math.max(1, Math.ceil(dist(a, b) / step))
  return Array.from({ length: n }, (_, i): Point => [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n])
}

/** Hai cánh của đầu mũi tên tại `to`, mở góc ±`spread` rad, dài `size`. */
export function arrowHead(from: Point, to: Point, size: number, spread = Math.PI / 7): [Point, Point] {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
  const wing = (a: number): Point => [to[0] - size * Math.cos(a), to[1] - size * Math.sin(a)]
  return [wing(angle - spread), wing(angle + spread)]
}

/**
 * Thêm điểm cho nét bút, bỏ điểm quá sát điểm trước (< minGap px) để nét không phình
 * hàng nghìn điểm khi rê chậm. Trả về mảng mới.
 */
export function appendPoint(points: readonly Point[], p: Point, minGap = 1.5): Point[] {
  const last = points[points.length - 1]
  if (last && dist(last, p) < minGap) return [...points]
  if (points.length >= MAX_POINTS_PER_STROKE) return [...points]
  return [...points, p]
}
