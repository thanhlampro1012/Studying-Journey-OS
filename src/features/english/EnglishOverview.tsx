/** Tab đầu của trang Tiếng Anh: hôm nay còn bao nhiêu từ phải ôn, và lối vào Phòng luyện IELTS. */
import { Sheet, button } from '@/components/paper'
import { Stacks } from '@/components/Stacks'
import { vocabAppUrl } from '@/lib/env'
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
    <div className="mx-auto grid w-full max-w-4xl items-start gap-6 md:grid-cols-[1.6fr_1fr]">
      <Sheet className="px-5 py-5 sm:px-6" aria-labelledby="vocab-title">
        <h2 id="vocab-title" className="hand text-xl text-primary">Từ vựng</h2>
        {stats ? <VocabStats stats={stats} onReview={() => onOpen('vocab')} /> : <NoVocabData onOpen={() => onOpen('vocab')} />}
      </Sheet>
      <Sheet className="px-5 py-5 sm:px-6" aria-labelledby="ielts-title">
        <h2 id="ielts-title" className="hand text-xl text-primary">Luyện IELTS</h2>
        <p className="mt-2 text-sm">Mỗi buổi hai tiếng: từ vựng, ngữ pháp, nghe chép chính tả, đọc, viết, nói. Trước khi vào nhớ bấm “Bắt đầu” trên cây thước để buổi học được ghi giờ.</p>
        <button type="button" onClick={() => onOpen('ielts')} className={`${button.plain} mt-4`}>{ieltsReady ? 'Vào phòng luyện' : 'Cách mở phòng luyện'}</button>
      </Sheet>
    </div>
  )
}

function VocabStats({ stats, onReview }: { stats: LinhLamStats; onReview: () => void }) {
  const { reviews, wrong } = stats.today
  return (
    <>
      <p className="mt-2">
        {stats.dueNow > 0 ? <>Hôm nay còn <strong>{stats.dueNow} từ</strong> phải ôn.</> : 'Hôm nay không còn từ nào phải ôn.'}
        {reviews > 0 && ` Đã ôn ${reviews} lượt${wrong ? `, quên ${wrong}` : ''}.`}
      </p>
      <p className="text-sm text-muted-foreground">Từ trước tới nay học được {stats.learned} từ.{stats.streak > 1 && ` Đang học liền ${stats.streak} ngày.`}</p>
      <button type="button" onClick={onReview} className={`${button.main} mt-4`}>{stats.dueNow > 0 ? `Ôn ${stats.dueNow} từ` : 'Học từ mới'}</button>
      {stats.lastDays.some((d) => d.reviews > 0) && (
        <figure className="mt-6">
          <figcaption className="text-sm font-semibold">Số lượt ôn hai tuần qua</figcaption>
          <Stacks unit="lượt ôn" items={stats.lastDays.map((d, i, all) => ({ key: d.day, label: `${Number(d.day.slice(8))}/${Number(d.day.slice(5, 7))}`, value: d.reviews, hot: i === all.length - 1 }))} />
        </figure>
      )}
    </>
  )
}

function NoVocabData({ onOpen }: { onOpen: () => void }) {
  return (
    <>
      <p className="mt-2 text-sm">
        {sameOrigin(vocabAppUrl)
          ? 'Trên máy này chưa học từ nào. Học vài từ rồi quay lại, chỗ này sẽ ghi số từ phải ôn mỗi ngày.'
          : 'Bản StudyOS đang mở nằm khác địa chỉ với app từ vựng nên không đếm được số từ phải ôn. Phần học từ vẫn dùng bình thường.'}
      </p>
      <button type="button" onClick={onOpen} className={`${button.main} mt-4`}>Học từ vựng</button>
    </>
  )
}
