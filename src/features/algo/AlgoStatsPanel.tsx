/**
 * Bảng thống kê Algo: ô số theo trạng thái + biểu đồ rating đã AC + tag phổ biến.
 * Mỗi biểu đồ chỉ một chuỗi -> một màu (primary), không cần chú giải; số liệu nằm trong tooltip
 * (hover/focus) và bảng ẩn cho trình đọc màn hình.
 */
import type { AlgoStatus } from '@/types/domain'
import { ALGO_STATUSES, RATING_BUCKET, type AlgoSummary } from './lib/algoStats'

interface Props {
  summary: AlgoSummary
  activeStatus: AlgoStatus | null
  activeTag: string | null
  onStatus: (s: AlgoStatus | null) => void
  onTag: (t: string | null) => void
}

export function AlgoStatsPanel({ summary, activeStatus, activeTag, onStatus, onTag }: Props) {
  const maxBucket = Math.max(1, ...summary.ratingBuckets.map((b) => b.solved))
  const maxTag = Math.max(1, ...summary.tags.map((t) => t.total))

  return (
    <section aria-label="Thống kê thuật toán" className="mt-4 space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Lọc theo trạng thái">
        {ALGO_STATUSES.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={activeStatus === s.value}
            onClick={() => onStatus(activeStatus === s.value ? null : s.value)}
            className={`rounded-xl border p-3 text-left transition-colors ${activeStatus === s.value ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-primary/50'}`}
          >
            <span className="block text-2xl font-semibold tabular-nums">{summary.byStatus[s.value]}</span>
            <span className="text-xs text-muted-foreground">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <figure className="rounded-xl border border-border bg-card p-3">
          <figcaption className="flex items-baseline justify-between text-sm font-medium">
            Bài đã AC theo rating
            <span className="text-xs font-normal text-muted-foreground">
              {summary.avgSolvedRating !== null ? `TB ${summary.avgSolvedRating} · cao nhất ${summary.maxSolvedRating}` : 'Chưa có dữ liệu'}
            </span>
          </figcaption>
          {summary.ratingBuckets.length > 0 ? (
            <>
              <div className="mt-3 flex h-28 items-end gap-0.5 border-b border-border" aria-hidden>
                {summary.ratingBuckets.map((b) => (
                  // Cột bao toàn chiều cao = vùng hover lớn hơn thanh dữ liệu
                  <div key={b.from} tabIndex={0} className="group relative flex h-full min-w-0 flex-1 items-end outline-none">
                    <div className="w-full rounded-t-[4px] bg-primary/80 group-hover:bg-primary group-focus:bg-primary" style={{ height: `${(b.solved / maxBucket) * 100}%` }} />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground shadow-lg group-hover:block group-focus:block">
                      {b.from}–{b.from + RATING_BUCKET - 1}: <strong className="tabular-nums">{b.solved}</strong> bài
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10px] tabular-nums text-muted-foreground" aria-hidden>
                <span>{summary.ratingBuckets[0]?.from}</span>
                <span>{(summary.ratingBuckets[summary.ratingBuckets.length - 1]?.from ?? 0) + RATING_BUCKET}</span>
              </div>
              <table className="sr-only">
                <caption>Số bài đã AC theo khoảng rating</caption>
                <tbody>
                  {summary.ratingBuckets.map((b) => (
                    <tr key={b.from}>
                      <th scope="row">
                        {b.from}–{b.from + RATING_BUCKET - 1}
                      </th>
                      <td>{b.solved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">AC bài có rating để thấy phân bố độ khó.</p>
          )}
        </figure>

        <figure className="rounded-xl border border-border bg-card p-3">
          <figcaption className="text-sm font-medium">Dạng bài hay gặp</figcaption>
          {summary.tags.length > 0 ? (
            <ul className="mt-2 space-y-1" aria-label="Bấm một dạng bài để lọc">
              {summary.tags.map((t) => (
                <li key={t.tag}>
                  <button
                    type="button"
                    aria-pressed={activeTag === t.tag}
                    onClick={() => onTag(activeTag === t.tag ? null : t.tag)}
                    title={`${t.tag}: ${t.solved}/${t.total} bài đã AC`}
                    className={`grid w-full grid-cols-[7rem_1fr_3rem] items-center gap-2 rounded-md px-1 py-0.5 text-left text-xs hover:bg-secondary ${activeTag === t.tag ? 'bg-primary/10' : ''}`}
                  >
                    <span className="truncate">{t.tag}</span>
                    <span className="h-2 rounded-r-[4px] bg-primary/80" style={{ width: `${(t.total / maxTag) * 100}%` }} aria-hidden />
                    <span className="text-right tabular-nums text-muted-foreground">
                      {t.solved}/{t.total}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">Gắn tag cho bài để thấy dạng nào mình còn yếu.</p>
          )}
        </figure>
      </div>
    </section>
  )
}
