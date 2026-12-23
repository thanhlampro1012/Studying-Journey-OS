/** Đếm bằng ô vuông gạch chéo, cách cả lớp hay kiểm phiếu trên bảng: mỗi ô đủ 5 nét. */
const STROKES = ['M4 4v16', 'M4 20h16', 'M20 20V4', 'M20 4H4', 'M4 20 20 4']
/** Nhiều hơn nữa thì hàng ô dài quá, chỉ còn số. */
const MAX_BOXES = 8

export function Tally({ count, className = 'text-destructive' }: { count: number; className?: string }) {
  const boxes = Math.ceil(count / 5)
  if (!count || boxes > MAX_BOXES) return null
  return (
    <span className={`inline-flex flex-wrap gap-1 ${className}`} aria-hidden>
      {Array.from({ length: boxes }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          {STROKES.slice(0, Math.min(5, count - i * 5)).map((d) => <path key={d} d={d} />)}
        </svg>
      ))}
    </span>
  )
}
