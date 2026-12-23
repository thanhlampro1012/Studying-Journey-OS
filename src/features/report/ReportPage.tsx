/**
 * Báo cáo tổng kết học kỳ (/report). Xuất PDF bằng chính trình duyệt (window.print -> "Lưu dưới dạng PDF"):
 * tiếng Việt luôn đúng, chữ là vector chọn/copy được, không cần thư viện PDF + font nhúng.
 * Mọi thứ ngoài báo cáo (thanh bên, cây thước) có `print:hidden` trong AppShell.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { useAllAttempts, useAllCards, useAllMistakes, useAllProblems, useFocusHistory, useReadiness } from '@/features/analytics/useAnalytics'
import { useProfile, useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import { ReportBody } from './ReportBody'
import { buildSemesterReport, currentSemester, lastDays, rangeLabel, type DateRange } from './lib/semesterReport'

type Preset = 'semester' | 'last90' | 'all'
const PRESETS = [['semester', 'Học kỳ này'], ['last90', '90 ngày qua'], ['all', 'Từ trước tới nay']] as const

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
    if (preset === 'last90') return { ...lastDays(now, 90), label: '90 ngày qua' }
    let first = now.getTime()
    const include = (iso: string | null) => { if (iso) first = Math.min(first, Date.parse(iso)) }
    for (const session of sessions.data ?? []) include(session.startedAt)
    for (const attempt of attempts.data ?? []) include(attempt.completedAt)
    for (const mistake of mistakes.data ?? []) include(mistake.createdAt)
    for (const problem of problems.data ?? []) include(problem.solvedAt)
    for (const card of cards.data ?? []) include(card.createdAt)
    const from = new Date(first)
    return { from: new Date(from.getFullYear(), from.getMonth(), from.getDate()), to: lastDays(now, 1).to, label: 'Từ trước tới nay' }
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
    document.title = `StudyOS báo cáo ${range.label.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`
    window.print()
    document.title = old
  }
  const t = report?.totals
  const empty = !!t && !t.sessions && !t.exams && !t.solved && !t.mistakesLogged && !t.cards

  return (
    <div className="mx-auto max-w-[210mm] print:max-w-none">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 print:hidden">
        <Link to="/analytics" className={cn(button.quiet, '-ml-2.5')}>Về trang Thống kê</Link>
        <select value={preset} onChange={(e) => setPreset(e.target.value as Preset)} aria-label="Khoảng thời gian" className={cn(field, 'mt-0 ml-auto w-auto')}>
          {PRESETS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" onClick={print} disabled={!report} className={cn(button.main, 'min-h-10')}>In hoặc lưu PDF</button>
      </div>

      <article aria-label="Báo cáo học kỳ" className="border border-border bg-card px-5 py-7 shadow-sheet sm:px-10 print:border-0 print:bg-transparent print:p-0 print:shadow-none">
        <header>
          <h1 className="hand text-3xl text-primary">Báo cáo học kỳ</h1>
          <dl className="mt-5 print:mt-2 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 print:grid-cols-2">
            <Line label="Họ và tên" hand>{profile.data?.displayName ?? ''}</Line>
            <Line label="Thời gian">{range.label}</Line>
            <Line label="Từ ngày">{rangeLabel(range)}</Line>
            <Line label="Ngày lập">{now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}</Line>
          </dl>
        </header>
        {!report && <div className="mt-6 h-64 animate-pulse bg-secondary" aria-busy />}
        {report && empty && <p className="mt-8 text-muted-foreground">{preset === 'all' ? 'Vở còn trắng: chưa có buổi học, bài thi hay lỗi sai nào.' : 'Khoảng này chưa học buổi nào. Thử chọn “Từ trước tới nay” ở phía trên.'}</p>}
        {report && !empty && <ReportBody report={report} />}
        <footer className="mt-10 print:mt-6 text-xs text-muted-foreground">Lập bằng StudyOS từ dữ liệu trong sổ. Điểm tính theo thang 10.</footer>
      </article>
    </div>
  )
}

/** Dòng điền tên như bìa học bạ: nhãn, rồi chữ nằm trên hàng chấm. */
function Line({ label, children, hand }: { label: string; children: ReactNode; hand?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}:</dt>
      <dd className={cn('min-w-min flex-1 border-b border-dotted border-foreground/60 pb-0.5', hand && 'hand text-lg text-primary')}>{children}</dd>
    </div>
  )
}
