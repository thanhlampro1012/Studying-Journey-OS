/**
 * Bố cục lực kiểu Fruchterman–Reingold (1991), viết tay thay vì kéo thêm d3-force (~40 KB):
 *  - Mọi cặp nút ĐẨY nhau với lực k²/d (nút gần nhau đẩy mạnh -> không chồng lên nhau).
 *  - Mỗi cạnh KÉO hai đầu với lực d²/k (như lò xo) -> ghi chú liên quan nằm gần nhau.
 *  - Lực đẩy chỉ tính trong bán kính 3k; lực hút về tâm giữ các cụm rời rạc (môn không liên quan) không trôi khỏi khung.
 *  - "Nhiệt độ" giảm dần mỗi vòng: đầu thì di chuyển mạnh để thoát thế xấu, cuối thì tinh chỉnh.
 * Mỗi vòng O(n² + e) -> chạy trong Web Worker. Vị trí đầu lấy từ PRNG có seed => cùng dữ liệu, cùng hình.
 */
import { mulberry32 } from '@/lib/random'

export interface LayoutOptions {
  width: number
  height: number
  iterations?: number
  seed?: number
  /** Khoảng trống quanh viền sau khi co giãn cho vừa khung. */
  padding?: number
}

export interface Point {
  x: number
  y: number
}

/** Lực hút về tâm, tỉ lệ với khoảng cách và k. */
const GRAVITY = 0.012
/** Chỉ đẩy nhau trong bán kính REPULSION_RANGE·k — cụm rời không bị đẩy ra tận góc (biến thể phổ biến của FR). */
const REPULSION_RANGE = 3

export function forceLayout(nodeCount: number, edges: ReadonlyArray<readonly [number, number]>, options: LayoutOptions): Point[] {
  const { width, height, iterations = 300, seed = 1, padding = 32 } = options
  if (nodeCount === 0) return []
  const cx = width / 2
  const cy = height / 2
  if (nodeCount === 1) return [{ x: cx, y: cy }]

  const rand = mulberry32(seed)
  const x = new Float64Array(nodeCount)
  const y = new Float64Array(nodeCount)
  for (let i = 0; i < nodeCount; i++) {
    x[i] = cx + (rand() - 0.5) * width * 0.6
    y[i] = cy + (rand() - 0.5) * height * 0.6
  }

  const k = Math.sqrt((width * height) / nodeCount) * 0.75
  const k2 = k * k
  const maxD2 = (REPULSION_RANGE * k) ** 2
  const dx = new Float64Array(nodeCount)
  const dy = new Float64Array(nodeCount)
  let temperature = Math.min(width, height) / 8
  const cooling = temperature / (iterations + 1)

  for (let it = 0; it < iterations; it++) {
    dx.fill(0)
    dy.fill(0)
    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        let ddx = (x[i] ?? 0) - (x[j] ?? 0)
        let ddy = (y[i] ?? 0) - (y[j] ?? 0)
        let d2 = ddx * ddx + ddy * ddy
        if (d2 < 0.01) {
          // Hai nút trùng chỗ: tách theo hướng ngẫu nhiên (có seed) thay vì chia cho 0
          ddx = rand() - 0.5
          ddy = rand() - 0.5
          d2 = ddx * ddx + ddy * ddy
        }
        if (d2 > maxD2) continue
        const f = k2 / d2 // = (k²/d) / d — nhân với ddx cho ra thành phần theo trục
        dx[i] = (dx[i] ?? 0) + ddx * f
        dy[i] = (dy[i] ?? 0) + ddy * f
        dx[j] = (dx[j] ?? 0) - ddx * f
        dy[j] = (dy[j] ?? 0) - ddy * f
      }
    }
    for (const [a, b] of edges) {
      const ddx = (x[a] ?? 0) - (x[b] ?? 0)
      const ddy = (y[a] ?? 0) - (y[b] ?? 0)
      const d = Math.sqrt(ddx * ddx + ddy * ddy) || 0.01
      const f = d / k // = (d²/k) / d
      dx[a] = (dx[a] ?? 0) - ddx * f
      dy[a] = (dy[a] ?? 0) - ddy * f
      dx[b] = (dx[b] ?? 0) + ddx * f
      dy[b] = (dy[b] ?? 0) + ddy * f
    }
    for (let i = 0; i < nodeCount; i++) {
      const gx = (dx[i] ?? 0) + (cx - (x[i] ?? 0)) * GRAVITY * k
      const gy = (dy[i] ?? 0) + (cy - (y[i] ?? 0)) * GRAVITY * k
      const len = Math.sqrt(gx * gx + gy * gy) || 1
      const step = Math.min(len, temperature)
      x[i] = (x[i] ?? 0) + (gx / len) * step
      y[i] = (y[i] ?? 0) + (gy / len) * step
    }
    temperature -= cooling
  }

  return fitToBox(x, y, width, height, padding)
}

/** Co giãn đều (giữ tỉ lệ) cho vừa khung, căn giữa. */
function fitToBox(x: Float64Array, y: Float64Array, width: number, height: number, padding: number): Point[] {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < x.length; i++) {
    minX = Math.min(minX, x[i] ?? 0)
    maxX = Math.max(maxX, x[i] ?? 0)
    minY = Math.min(minY, y[i] ?? 0)
    maxY = Math.max(maxY, y[i] ?? 0)
  }
  const spanX = maxX - minX || 1
  const spanY = maxY - minY || 1
  const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY)
  const offX = (width - spanX * scale) / 2
  const offY = (height - spanY * scale) / 2
  return Array.from(x, (xi, i) => ({ x: offX + (xi - minX) * scale, y: offY + ((y[i] ?? 0) - minY) * scale }))
}

/** Đổi đồ thị (khóa chuỗi) sang dạng chỉ số mà forceLayout cần — gửi qua Worker rẻ hơn. */
export function toIndexedEdges(keys: readonly string[], edges: ReadonlyArray<{ source: string; target: string }>): Array<[number, number]> {
  const index = new Map(keys.map((k, i) => [k, i]))
  const result: Array<[number, number]> = []
  for (const e of edges) {
    const a = index.get(e.source)
    const b = index.get(e.target)
    if (a !== undefined && b !== undefined) result.push([a, b])
  }
  return result
}
