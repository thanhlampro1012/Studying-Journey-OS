/**
 * Benchmark logic lõi — chạy: `npm run bench` (KHÔNG chạy trong `npm test` / CI vì phụ thuộc tốc độ máy).
 * Dùng tinybench (thư viện mà Vitest dùng bên dưới) trong một file test riêng, in bảng kết quả.
 * Dữ liệu sinh bằng PRNG có seed -> mỗi lần chạy cùng một đầu vào. Số liệu dùng cho bảng hiệu năng trong README.
 */
import { Bench } from 'tinybench'
import { expect, it } from 'vitest'
import { forceLayout } from '@/features/graph/lib/forceLayout'
import { mulberry32 } from '@/lib/random'
import { rankItems } from '@/lib/search'
import { reviewCard, type Sm2Grade, type Sm2State } from '@/lib/sm2'

function randomGraph(n: number, edgesPerNode: number, seed = 7): Array<[number, number]> {
  const rnd = mulberry32(seed)
  const edges: Array<[number, number]> = []
  for (let i = 1; i < n; i++) for (let k = 0; k < edgesPerNode; k++) edges.push([i, Math.floor(rnd() * i)])
  return edges
}

it('benchmark logic lõi', { timeout: 120_000 }, async () => {
  const bench = new Bench({ time: 800, warmupTime: 200 })

  for (const n of [50, 150, 300]) {
    const edges = randomGraph(n, 2)
    bench.add(`Bố cục đồ thị: ${n} nút / ${edges.length} cạnh (300 vòng)`, () => {
      forceLayout(n, edges, { width: 900, height: 600, iterations: 300, seed: 1 })
    })
  }

  const rnd = mulberry32(3)
  const words = ['Mạng', 'máy', 'tính', 'định', 'tuyến', 'OSPF', 'Dijkstra', 'Hệ', 'điều', 'hành', 'tiến', 'trình', 'luồng', 'Cơ', 'sở', 'dữ', 'liệu', 'chỉ', 'mục']
  const items = Array.from({ length: 2000 }, (_, i) => ({
    title: `${Array.from({ length: 4 }, () => words[Math.floor(rnd() * words.length)]).join(' ')} #${i}`,
  }))
  bench.add('Tìm Ctrl+K không dấu: 2.000 mục, "dinh tuyen"', () => {
    rankItems(items, 'dinh tuyen', (item) => [item.title])
  })

  const now = new Date('2026-12-01T08:00:00Z')
  const grades: Sm2Grade[] = [1, 3, 4, 5]
  bench.add('SM-2: chấm 10.000 thẻ liên tiếp', () => {
    let s: Sm2State = { easeFactor: 2.5, intervalDays: 0, repetitions: 0 }
    for (let i = 0; i < 10_000; i++) s = reviewCard(s, grades[i % 4] ?? 4, now)
  })

  await bench.run()

  const rows = bench.tasks.map((t) => {
    const r = t.result
    const stats = r && 'latency' in r ? r.latency : null
    return { 'Tác vụ': t.name, 'TB (ms)': stats ? +stats.mean.toFixed(2) : NaN, 'p99 (ms)': stats ? +stats.p99.toFixed(2) : NaN, 'Số lần': stats ? stats.samplesCount : 0 }
  })
  // oxlint-disable-next-line no-console -- in bảng kết quả benchmark
  console.table(rows)
  expect(rows.every((row) => Number.isFinite(row['TB (ms)']))).toBe(true)
})
