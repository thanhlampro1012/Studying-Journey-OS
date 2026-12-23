/** Nội dung báo cáo học kỳ, xếp như trang học bạ: lời kể, bảng điểm từng môn, thời gian theo tháng, chỗ cần học lại. */
import { Stacks } from '@/components/Stacks'
import { Tally } from '@/components/Tally'
import { scoreOutOfTen } from '@/features/exam/lib/teacherNote'
import { ROOT_CAUSES } from '@/features/mistakes/lib/mistakes'
import { cn } from '@/lib/cn'
import { reportStory } from './lib/reportStory'
import type { SemesterReport } from './lib/semesterReport'

const cell = 'border border-foreground/50 px-2.5 py-1.5 print:px-2 print:py-1'
const HEADS = ['Tự học', 'Chương', 'Đề đã thi', 'Điểm trung bình', 'Lỗi chưa sửa', 'Sẵn sàng']
/** Cột tháng ghi giờ tròn cho đỡ chật; dưới một giờ thì ghi phút. */
const short = (minutes: number) => (minutes < 60 ? `${minutes} phút` : `${String(Math.round(minutes / 6) / 10).replace('.', ',')} giờ`)

export function ReportBody({ report }: { report: SemesterReport }) {
  const none = <span className="text-muted-foreground">không có</span>
  return (
    <div className="mt-6 space-y-8 print:mt-4 print:space-y-5">
      <p className="max-w-prose text-base leading-7 print:max-w-none print:text-sm print:leading-6">{reportStory(report.totals).join(' ')}</p>

      <section className="report-block">
        <h2 className="mb-2 text-lg font-bold">Bảng điểm các môn</h2>
        <div className="overflow-x-auto print:overflow-visible">
          <table className="stack-table w-full border-collapse text-sm sm:min-w-[38rem] print:min-w-0">
            <thead>
              <tr>
                <th scope="col" className={cn(cell, 'text-left')}>Môn</th>
                {HEADS.map((h) => <th key={h} scope="col" className={cell}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {report.subjects.map((r) => (
                <tr key={r.subject.id} className="text-center">
                  <th scope="row" className={cn(cell, 'text-left')}>{r.subject.name}</th>
                  <td data-label={HEADS[0]} className={cn(cell, 'whitespace-nowrap')}>{r.minutes ? short(r.minutes) : none}</td>
                  <td data-label={HEADS[1]} className={cell}>{r.subject.targetChapters ? `${r.subject.completedChapters}/${r.subject.targetChapters}` : none}</td>
                  <td data-label={HEADS[2]} className={cell}>{r.exams}</td>
                  <td data-label={HEADS[3]} className={cn(cell, 'font-bold')}>{r.avgScore === null ? <span className="font-normal text-muted-foreground">chưa thi</span> : scoreOutOfTen(r.avgScore)}</td>
                  <td data-label={HEADS[4]} className={cell}>{r.openMistakes}</td>
                  <td data-label={HEADS[5]} className={cell}>{r.readiness === null ? <span className="text-muted-foreground">chưa đủ</span> : <span className="hand text-lg text-destructive">{scoreOutOfTen(r.readiness)}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {report.totals.minutes > 0 && (
        <section className="report-block">
          <h2 className="mb-1 text-lg font-bold">Tự học theo tháng</h2>
          <Stacks unit="" items={report.months.map((m) => ({ key: m.key, label: m.label, value: m.minutes, text: short(m.minutes) }))} />
        </section>
      )}

      <section className="report-block grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <h2 className="mb-1.5 text-lg font-bold">Chương nên học lại</h2>
          {report.weakChapters.length === 0 ? <p className="text-sm text-muted-foreground">Chưa làm đề nào trong khoảng này.</p> : (
            <ul className="border-t border-foreground/50 text-sm">
              {report.weakChapters.map((c) => (
                <li key={c.chapterTag} className="flex justify-between gap-3 border-b border-border py-1.5">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{c.chapterTag}</span>
                  <span className="shrink-0 tabular-nums">sai {c.total - c.correct} trên {c.total}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-1.5 text-lg font-bold">Sai vì đâu</h2>
          {report.rootCauses.length === 0 ? <p className="text-sm text-muted-foreground">Không ghi lỗi sai nào trong khoảng này.</p> : (
            <ul className="border-t border-foreground/50 text-sm">
              {report.rootCauses.map((c) => (
                <li key={c.cause} className="flex items-center gap-3 border-b border-border py-1.5">
                  <span className="w-[min(8rem,45%)] shrink-0">{ROOT_CAUSES.find((r) => r.value === c.cause)?.label ?? c.cause}</span>
                  <span className="min-w-0 flex-1"><Tally count={c.count} /></span>
                  <span className="tabular-nums">{c.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Mấy dòng trống để viết tay sau khi in: tự nhận xét, hoặc đưa người thân, giáo viên ghi */}
      <section className="report-block hidden print:block">
        <h2 className="text-lg font-bold">Tự nhận xét</h2>
        <div className="mt-1 space-y-8 pt-7" aria-hidden>{[0, 1, 2].map((i) => <div key={i} className="border-b border-dotted border-foreground/60" />)}</div>
      </section>
    </div>
  )
}
