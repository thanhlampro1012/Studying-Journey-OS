/** Bảng điểm như học bạ: mỗi môn một dòng, ba mặt, một điểm sẵn sàng và lời nhận xét. */
import { Link } from 'react-router'
import { scoreOutOfTen } from '@/features/exam/lib/teacherNote'
import { cn } from '@/lib/cn'
import { READINESS_LABEL, type ReadinessPart } from '@/lib/readiness'
import { PARTS, weakestSpot } from './lib/weakSpot'
import type { SubjectReadiness } from './useAnalytics'

const examIn = (days: number | null) => (days === null ? 'chưa có ngày thi' : days < 0 ? 'đã thi' : days === 0 ? 'thi hôm nay' : `còn ${days} ngày`)
const cell = 'border border-foreground/50 px-3 py-2'

export function ReadinessPanel({ items }: { items: SubjectReadiness[] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Thêm môn học ở <Link to="/" className="text-primary underline">bàn học</Link> thì bảng này mới có dòng.</p>
  const weak = weakestSpot(items)
  const show = (it: SubjectReadiness, part: ReadinessPart) => {
    if (part === 'coverage' && !it.subject.targetChapters) return 'không tính'
    const v = it.readiness.parts[part]
    if (v === null) return 'chưa có'
    return part === 'exam' ? scoreOutOfTen(v * 100) : `${Math.round(v * 100)}%`
  }
  return (
    <>
      <div className="overflow-x-auto">
        <table className="stack-table w-full border-collapse bg-card text-sm sm:min-w-[44rem]">
          <thead>
            <tr>
              <th scope="col" className={cn(cell, 'text-left')}>Môn</th>
              {PARTS.map((p) => <th key={p} scope="col" className={cn(cell, 'w-24')}>{READINESS_LABEL[p]}</th>)}
              <th scope="col" className={cn(cell, 'w-24')}>Sẵn sàng</th>
              <th scope="col" className={cn(cell, 'w-[34%] text-left')}>Nhận xét</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.subject.id}>
                <th scope="row" className={cn(cell, 'border-l-4 text-left font-semibold')} style={{ borderLeftColor: it.subject.colorHex }}>
                  {it.subject.name}
                  <span className="block font-normal text-muted-foreground">{examIn(it.readiness.daysLeft)}</span>
                </th>
                {PARTS.map((p) => {
                  const empty = it.readiness.parts[p] === null
                  const worst = weak?.part === p && weak.subjectName === it.subject.name
                  return <td key={p} data-label={READINESS_LABEL[p]} className={cn(cell, 'text-center tabular-nums', empty && 'text-muted-foreground', worst && 'font-bold text-destructive underline decoration-2 underline-offset-4')}>{show(it, p)}</td>
                })}
                <td data-label="Sẵn sàng" className={cn(cell, 'text-center')}>
                  {it.readiness.score === null ? <span className="text-muted-foreground">chưa đủ</span> : <span className="hand text-xl text-destructive">{scoreOutOfTen(it.readiness.score)}</span>}
                </td>
                <td className={cn(cell, 'whole')}>{it.readiness.advice}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {weak && <>Hổng nhất là {READINESS_LABEL[weak.part].toLocaleLowerCase('vi')} của môn {weak.subjectName}, gạch đỏ trong bảng. </>}
        Điểm sẵn sàng tính theo thang 10: chương đã học 35%, thi thử 40% (đề mới làm nặng hơn đề cũ), thẻ đã nhớ 25%.
      </p>
    </>
  )
}
