/** Nội dung báo cáo học kỳ: số tổng, biểu đồ theo tháng, bảng theo môn, điểm yếu. */
import { ROOT_CAUSES } from '@/features/mistakes/lib/mistakes'
import { formatDuration } from '@/features/analytics/lib/wrapupCard'
import type { SemesterReport } from './lib/semesterReport'

export function ReportBody({ report }: { report: SemesterReport }) {
  const t = report.totals
  const maxMonth = Math.max(1, ...report.months.map((m) => m.minutes))
  const stats = [
    { label: 'Thời gian tập trung', value: formatDuration(t.minutes), sub: `${t.sessions} phiên` },
    { label: 'Số ngày có học', value: String(t.activeDays), sub: `chuỗi dài nhất ${t.longestStreak} ngày` },
    { label: 'Thi thử', value: String(t.exams), sub: t.avgScore === null ? 'chưa có lượt thi' : `điểm TB ${t.avgScore}%` },
    { label: 'Lỗi sai ghi lại', value: String(t.mistakesLogged), sub: `${t.mistakesMastered} đã khắc phục` },
    { label: 'Thẻ ôn SM-2', value: String(t.cards), sub: `${t.matureCards} thẻ đã vững (≥ 21 ngày)` },
    ...(t.solved > 0 ? [{ label: 'Bài thuật toán đã giải', value: String(t.solved), sub: 'trong khoảng này' }] : []),
  ]

  return (
    <div className="mt-6 space-y-7">
      <section className="report-block grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{s.value}</p>
            <p className="text-[11px] text-muted-foreground">{s.sub}</p>
          </div>
        ))}
      </section>

      <section className="report-block">
        <h2 className="mb-3 text-sm font-semibold">Thời gian tập trung theo tháng</h2>
        <div className="flex h-36 items-end gap-2 border-b border-border">
          {report.months.map((m) => (
            <div key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {m.minutes > 0 && <span className="text-[10px] tabular-nums text-muted-foreground">{formatDuration(m.minutes)}</span>}
              <div className="w-full max-w-12 rounded-t bg-primary" style={{ height: `${(m.minutes / maxMonth) * 80}%`, minHeight: m.minutes > 0 ? 3 : 0 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-2">
          {report.months.map((m) => (
            <span key={m.key} className="flex-1 text-center text-[11px] text-muted-foreground">
              {m.label}
            </span>
          ))}
        </div>
      </section>

      <section className="report-block">
        <h2 className="mb-2 text-sm font-semibold">Theo từng môn</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-1.5 font-medium">Môn học</th>
              <th className="py-1.5 text-right font-medium">Tập trung</th>
              <th className="py-1.5 text-right font-medium">Chương</th>
              <th className="py-1.5 text-right font-medium">Thi thử</th>
              <th className="py-1.5 text-right font-medium">Lỗi chưa sửa</th>
              <th className="py-1.5 text-right font-medium">Sẵn sàng</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {report.subjects.map((r) => (
              <tr key={r.subject.id} className="border-b border-border/60">
                <td className="py-1.5">
                  <span className="mr-2 inline-block size-2 rounded-full align-middle" style={{ backgroundColor: r.subject.colorHex }} aria-hidden />
                  {r.subject.name}
                </td>
                <td className="py-1.5 text-right">{r.minutes ? formatDuration(r.minutes) : '—'}</td>
                <td className="py-1.5 text-right">
                  {r.subject.targetChapters ? `${r.subject.completedChapters}/${r.subject.targetChapters}` : '—'}
                </td>
                <td className="py-1.5 text-right">{r.exams ? `${r.exams} · ${r.avgScore}%` : '—'}</td>
                <td className="py-1.5 text-right">{r.openMistakes}</td>
                <td className="py-1.5 text-right font-medium">{r.readiness ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="report-block grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold">Chương làm sai nhiều</h2>
          {report.weakChapters.length === 0 ? (
            <p className="text-xs text-muted-foreground">Chưa đủ dữ liệu thi thử.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {report.weakChapters.map((c) => (
                <li key={c.chapterTag} className="flex justify-between gap-2">
                  <span className="truncate">{c.chapterTag}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{Math.round(c.accuracy * 100)}% đúng</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold">Nguyên nhân lỗi sai</h2>
          {report.rootCauses.length === 0 ? (
            <p className="text-xs text-muted-foreground">Không có lỗi sai mới trong khoảng này.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {report.rootCauses.map((c) => (
                <li key={c.cause} className="flex justify-between gap-2">
                  <span>{ROOT_CAUSES.find((r) => r.value === c.cause)?.label ?? c.cause}</span>
                  <span className="tabular-nums text-muted-foreground">{c.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
