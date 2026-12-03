/**
 * Bộ sinh số giả ngẫu nhiên có seed (mulberry32). Dùng chung cho dữ liệu demo và bố cục Knowledge Graph:
 * cùng seed -> cùng dãy số, nên kết quả lặp lại được (test ổn định, đồ thị không "nhảy" mỗi lần mở).
 */
/** PRNG 32-bit nhỏ gọn — không dùng cho bảo mật. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}
