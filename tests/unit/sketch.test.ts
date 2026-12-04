import { beforeEach, describe, expect, it } from 'vitest'
import {
  appendPoint,
  arrowHead,
  samplesBetween,
  distToSegment,
  eraseAt,
  hitStroke,
  parseSketch,
  serializeSketch,
  type Stroke,
} from '@/features/scratchpad/lib/sketch'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'

const line = (id: string, a: [number, number], b: [number, number]): Stroke => ({ id, shape: 'line', ink: 'ink', width: 2, points: [a, b] })
const node = (id: string, c: [number, number], r: number): Stroke => ({ id, shape: 'node', ink: 'accent', width: 2, points: [c, [c[0] + r, c[1]]] })

describe('Bảng nháp — hình học', () => {
  it('khoảng cách tới đoạn thẳng: chiếu vuông góc, ngoài đoạn thì tính tới đầu mút', () => {
    expect(distToSegment([5, 3], [0, 0], [10, 0])).toBe(3)
    expect(distToSegment([13, 4], [0, 0], [10, 0])).toBe(5)
    expect(distToSegment([1, 1], [2, 2], [2, 2])).toBeCloseTo(Math.SQRT2)
  })

  it('tẩy chạm đường thẳng trong tầm (tol + nửa độ dày), không chạm khi ở xa', () => {
    const s = line('a', [0, 0], [100, 0])
    expect(hitStroke(s, [50, 8], 8)).toBe(true)
    expect(hitStroke(s, [50, 12], 8)).toBe(false)
  })

  it('tẩy nút đồ thị chỉ khi chạm VIỀN, bấm vào giữa vòng tròn không xóa', () => {
    const n = node('n', [50, 50], 20)
    expect(hitStroke(n, [70, 50], 4)).toBe(true)
    expect(hitStroke(n, [50, 50], 4)).toBe(false)
  })

  it('eraseAt trả về CHÍNH mảng cũ nếu không xóa gì', () => {
    const strokes = [line('a', [0, 0], [10, 0]), line('b', [0, 50], [10, 50])]
    expect(eraseAt(strokes, [200, 200], 8)).toBe(strokes)
    expect(eraseAt(strokes, [5, 1], 8).map((s) => s.id)).toEqual(['b'])
  })

  it('đầu mũi tên đối xứng qua thân, nằm phía sau mũi', () => {
    const [a, b] = arrowHead([0, 0], [100, 0], 10)
    expect(a[0]).toBeLessThan(100)
    expect(a[0]).toBeCloseTo(b[0])
    expect(a[1]).toBeCloseTo(-b[1])
  })

  it('cục tẩy quét nhanh: lấy điểm cách đều trên đoạn đã đi qua -> không nhảy cóc qua nét', () => {
    const pts = samplesBetween([0, 0], [0, 30], 4)
    expect(pts).toHaveLength(8)
    expect(pts.at(-1)).toEqual([0, 30])
    // đường ngang y = 15 nằm giữa 2 sự kiện chuột (y = 0 và y = 30): xét từng điểm mẫu thì chạm
    const s = line('a', [-50, 15], [50, 15])
    expect(hitStroke(s, [0, 0], 8) || hitStroke(s, [0, 30], 8)).toBe(false)
    expect(pts.some((p) => hitStroke(s, p, 8))).toBe(true)
  })

  it('nét bút bỏ điểm quá sát điểm trước', () => {
    expect(appendPoint([[0, 0]], [0.5, 0.5])).toHaveLength(1)
    expect(appendPoint([[0, 0]], [3, 0])).toHaveLength(2)
  })
})

describe('Bảng nháp — lưu trữ', () => {
  it('serialize -> parse giữ nguyên; dữ liệu hỏng / sai kiểu -> bảng trống', () => {
    const strokes = [line('a', [1, 2], [3, 4]), node('n', [5, 5], 3)]
    expect(parseSketch(serializeSketch(strokes))).toEqual(strokes)
    expect(parseSketch('{hỏng')).toEqual([])
    expect(parseSketch(JSON.stringify({ version: 1, strokes: [{ id: 'x', shape: 'laser', ink: 'ink', width: 2, points: [[0, 0]] }] }))).toEqual([])
    expect(parseSketch(JSON.stringify({ version: 2, strokes: [] }))).toEqual([])
    expect(parseSketch(null)).toEqual([])
  })
})

describe('Bảng nháp — hoàn tác', () => {
  beforeEach(() => useScratchpadStore.setState({ strokes: [], past: [], future: [] }))

  it('vẽ -> hoàn tác -> làm lại; vẽ nét mới thì mất nhánh "làm lại"', () => {
    const st = useScratchpadStore.getState
    st().commit([line('a', [0, 0], [1, 1])])
    st().commit([...st().strokes, line('b', [0, 0], [2, 2])])
    expect(st().strokes.map((s) => s.id)).toEqual(['a', 'b'])
    st().undo()
    expect(st().strokes.map((s) => s.id)).toEqual(['a'])
    st().redo()
    expect(st().strokes.map((s) => s.id)).toEqual(['a', 'b'])
    st().undo()
    st().commit([...st().strokes, line('c', [0, 0], [3, 3])])
    expect(st().future).toEqual([])
    expect(st().strokes.map((s) => s.id)).toEqual(['a', 'c'])
  })

  it('"Xóa hết" cũng hoàn tác được; commit cùng mảng không tạo bước thừa', () => {
    const st = useScratchpadStore.getState
    st().commit([line('a', [0, 0], [1, 1])])
    st().commit(st().strokes)
    expect(st().past).toHaveLength(1)
    st().clear()
    expect(st().strokes).toEqual([])
    st().undo()
    expect(st().strokes.map((s) => s.id)).toEqual(['a'])
  })
})
