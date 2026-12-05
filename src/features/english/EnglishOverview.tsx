/** Tab "Tổng quan" của trang Tiếng Anh: tiến độ từ vựng đọc từ LinhLam + lối vào Phòng luyện IELTS. */
import { BookA, Flame, GraduationCap, Layers, NotebookPen } from 'lucide-react'
import { vocabAppUrl } from '@/lib/env'
import { cn } from '@/lib/cn'
import type { LinhLamStats } from './lib/linhlamStats'

interface Props {
  stats: LinhLamStats | null
  ieltsReady: boolean
  onOpen: (tab: 'vocab' | 'ielts') => void
}

const sameOrigin = (url: string | null) => {
  if (!url) return false
  try {
    return new URL(url).origin === window.location.origin
  } catch {
    return false
  }
}

export function EnglishOverview({ stats, ieltsReady, onOpen }: Props) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <section className="rounded-xl border border-border bg-card p-4">
        <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <BookA className="size-4 text-primary" aria-hidden /> Từ vựng · LinhLamEnglish
          </h2>
          <span className="text-xs text-muted-foreground">Lịch ôn do LinhLam quản lý, StudyOS chỉ đọc</span>
        </header>
        {stats ? <VocabStats stats={stats} onReview={() => onOpen('vocab')} /> : <NoVocabData onOpen={() => onOpen('vocab')} />}
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
          <GraduationCap className="size-4 text-primary" aria-hidden /> Phòng luyện IELTS
        </h2>
        <p className="text-sm text-muted-foreground">
          Mỗi buổi 120 phút: từ vựng, ngữ pháp, nghe chép chính tả, đọc, viết và nói, kèm sổ lỗi và ôn tập. Bật đồng hồ ở Focus Dock trước khi vào học để
          thời gian được tính vào Thống kê.
        </p>
        <button
          type="button"
          onClick={() => onOpen('ielts')}
          className="pressable mt-3 flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <NotebookPen className="size-4" aria-hidden /> {ieltsReady ? 'Vào phòng luyện' : 'Xem cách mở phòng luyện'}
        </button>
      </section>
    </div>
  )
}

function VocabStats({ stats, onReview }: { stats: LinhLamStats; onReview: () => void }) {
  const tiles = [
    { label: 'Đến hạn ôn', value: stats.dueNow, icon: Layers, accent: stats.dueNow > 0 },
    { label: 'Từ đã học', value: stats.learned, icon: BookA, accent: false },
    { label: 'Chuỗi ngày', value: stats.streak, icon: Flame, accent: false },
    { label: 'Lượt ôn hôm nay', value: stats.today.reviews, icon: GraduationCap, accent: false },
  ]
  const max = Math.max(1, ...stats.lastDays.map((d) => d.reviews))
  const total = stats.lastDays.reduce((a, d) => a + d.reviews, 0)
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((t) => (
          // dt trước dd đúng chuẩn HTML; flex-col-reverse để con số vẫn nằm trên
          <div key={t.label} className="flex flex-col-reverse rounded-lg border border-border p-3">
            <dt className="text-xs text-muted-foreground">{t.label}</dt>
            <dd className={cn('flex items-center gap-1.5 text-xl font-semibold tabular-nums', t.accent && 'text-primary')}>
              <t.icon className="size-4" aria-hidden /> {t.value}
            </dd>
          </div>
        ))}
      </dl>

      <figure>
        <figcaption className="mb-2 text-xs text-muted-foreground">Lượt ôn 14 ngày qua · tổng {total}</figcaption>
        <div className="flex h-24 items-end gap-1" role="img" aria-label={`Lượt ôn 14 ngày qua: ${stats.lastDays.map((d) => d.reviews).join(', ')}`}>
          {stats.lastDays.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.reviews} lượt ôn, ${d.newWords} từ mới`}>
              <div className="rounded-t bg-primary/80 transition-[height] duration-500" style={{ height: `${Math.max(d.reviews ? 6 : 2, (d.reviews / max) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground" aria-hidden>
          <span>14 ngày trước</span>
          <span>Hôm nay</span>
        </div>
      </figure>

      <button
        type="button"
        onClick={onReview}
        className="pressable rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {stats.dueNow > 0 ? `Ôn ${stats.dueNow} từ đến hạn` : 'Học từ mới'}
      </button>
    </div>
  )
}

function NoVocabData({ onOpen }: { onOpen: () => void }) {
  const shared = sameOrigin(vocabAppUrl)
  return (
    <div className="space-y-3 text-sm text-muted-foreground">
      {shared ? (
        <p>Chưa có dữ liệu từ vựng trên trình duyệt này. Mở tab Từ vựng, học vài từ là số liệu hiện ở đây.</p>
      ) : (
        <p>
          Số liệu chỉ đọc được khi StudyOS và LinhLam chạy cùng tên miền (bản trên GitHub Pages). Bạn đang mở StudyOS ở{' '}
          <span className="font-mono text-foreground">{window.location.origin}</span>, tab Từ vựng vẫn dùng bình thường.
        </p>
      )}
      <button type="button" onClick={onOpen} className="rounded-md border border-border px-3 py-1.5 text-foreground hover:bg-secondary">
        Mở Từ vựng
      </button>
    </div>
  )
}
