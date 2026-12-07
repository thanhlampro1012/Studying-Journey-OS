/**
 * Báo cáo tổng kết học kỳ (/report). Xuất PDF bằng chính trình duyệt (window.print -> "Lưu dưới dạng PDF"):
 * tiếng Việt luôn đúng, chữ là vector chọn/copy được, không cần thư viện PDF + font nhúng.
 * Mọi thứ ngoài báo cáo (sidebar, Focus Dock, thanh Demo) có `print:hidden` trong AppShell.
 */
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { useAllAttempts, useAllCards, useAllMistakes, useAllProblems, useFocusHistory, useReadiness } from '@/features/analytics/useAnalytics'
import { formatDuration } from '@/features/analytics/lib/wrapupCard'
import { useProfile, useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import { ReportBody } from './ReportBody'
import { buildSemesterReport, currentSemester, lastDays, rangeLabel, type DateRange } from './lib/semesterReport'

type Preset = 'semester' | 'last90' | 'all'

export default function ReportPage() {
  const [preset, setPreset] = useState<Preset>('semester')
  const now = useMemo(() => new Date(), [])
  const since = preset === 'all' ? new Date(0) : preset === 'semester' ? currentSemester(now).from : lastDays(now, 90).from
  const sessions = useFocusHistory(true, since.toISOString())
  const attempts = useAllAttempts()
  const cards = useAllCards()
  const mistakes = useAllMistakes()
  const problems = useAllProblems()
  const subjects = useSubjects()
  const profile = useProfile()
  const readiness = useReadiness()
  const range = useMemo<DateRange & { label: string }>(() => {
    if (preset === 'semester') return currentSemester(now)
    if (preset === 'last90') return { ...lastDays(now, 90), label: '90 ngày gần nhất' }
    let first = now.getTime()
    const include = (iso: string | null) => { if (iso) first = Math.min(first, Date.parse(iso)) }
    for (const session of sessions.data ?? []) include(session.startedAt)
    for (const attempt of attempts.data ?? []) include(attempt.completedAt)
    for (const mistake of mistakes.data ?? []) include(mistake.createdAt)
    for (const problem of problems.data ?? []) include(problem.solvedAt)
    for (const card of cards.data ?? []) include(card.createdAt)
    const from = new Date(first)
    return { from: new Date(from.getFullYear(), from.getMonth(), from.getDate()), to: lastDays(now, 1).to, label: 'Toàn bộ dữ liệu' }
  }, [preset, now, sessions.data, attempts.data, mistakes.data, problems.data, cards.data])

  const report = useMemo(() => {
    if (!sessions.data || !attempts.data || !cards.data || !mistakes.data || !problems.data || !subjects.data || !readiness.data) return null
    const map = new Map(readiness.data.map((r) => [r.subject.id, r.readiness]))
    return buildSemesterReport(
      { sessions: sessions.data, attempts: attempts.data, cards: cards.data, mistakes: mistakes.data, problems: problems.data, subjects: subjects.data, readiness: map },
      range,
    )
  }, [sessions.data, attempts.data, cards.data, mistakes.data, problems.data, subjects.data, readiness.data, range])

  const print = () => {
    // Tên file PDF gợi ý = tiêu đề trang lúc in
    const old = document.title
    document.title = `StudyOS - Bao cao ${range.label.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`
    window.print()
    document.title = old
  }

  return (
    <div className="mx-auto max-w-[210mm] space-y-4 print:max-w-none">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link to="/analytics" className="pressable flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Thống kê
        </Link>
        <div role="radiogroup" aria-label="Khoảng thời gian" className="ml-auto flex rounded-md border border-border p-0.5 text-xs">
          {(
            [
              ['semester', 'Học kỳ này'],
              ['last90', '90 ngày'],
              ['all', 'Toàn bộ'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={preset === value}
              onClick={() => setPreset(value)}
              className={cn('rounded px-2.5 py-1', preset === value ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={print}
          disabled={!report}
          className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Printer className="size-4" aria-hidden /> Xuất PDF
        </button>
      </div>
      <p className="text-xs text-muted-foreground print:hidden">
        Bấm "Xuất PDF" rồi chọn máy in <strong>"Lưu dưới dạng PDF"</strong> (Microsoft Print to PDF cũng được). Nên bật "Đồ họa nền" để giữ màu biểu đồ.
      </p>

      <article
        aria-label="Báo cáo học kỳ"
        className="report-sheet rounded-xl border border-border bg-card p-8 print:rounded-none print:border-0 print:bg-transparent print:p-0"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-5" /> StudyOS
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Báo cáo tổng kết · {range.label}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {profile.data?.displayName ?? 'Người học'} · {rangeLabel(range)}
            </p>
          </div>
          <p className="text-right text-xs text-muted-foreground">
            Xuất ngày
            <br />
            {now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
          </p>
        </header>
        {report ? (
          report.totals.sessions === 0 && report.totals.exams === 0 && report.totals.solved === 0 && report.totals.mistakesLogged === 0 && report.totals.cards === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Chưa có phiên tập trung hay lượt thi nào trong khoảng này. Thử chọn "Toàn bộ".
            </p>
          ) : (
            <ReportBody report={report} />
          )
        ) : (
          <div className="mt-6 h-64 animate-pulse rounded-lg bg-secondary" />
        )}
        <footer className="mt-8 border-t border-border pt-3 text-[11px] text-muted-foreground">
          Tạo bởi StudyOS — số liệu tính trên máy từ phiên tập trung, thẻ ôn SM-2, lượt thi thử và kho lỗi sai.
          {report && ` Tổng thời gian tập trung: ${formatDuration(report.totals.minutes)}.`}
        </footer>
      </article>
    </div>
  )
}
