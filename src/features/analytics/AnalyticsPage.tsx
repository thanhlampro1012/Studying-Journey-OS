/**
 * Thống kê (Chặng 5): heatmap 12 tháng, chuỗi ngày học, Readiness Score từng môn, tổng kết tuần,
 * dự báo thẻ đến hạn, điểm yếu. Lazy-load.
 */
import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { DueForecast, Panel, Weakness, WeeklyWrapUp } from './InsightCards'
import { ReadinessPanel } from './ReadinessPanel'
import { StudyHeatmap } from './StudyHeatmap'
import { buildHeatmap, chapterWeakness, dueForecast, minutesByDay, streaks, weeklyWrapUp } from './lib/studyStats'
import { useAllAttempts, useAllCards, useAllMistakes, useAllProblems, useFocusHistory, useReadiness } from './useAnalytics'

export default function AnalyticsPage() {
  const sessions = useFocusHistory()
  const attempts = useAllAttempts()
  const cards = useAllCards()
  const mistakes = useAllMistakes()
  const problems = useAllProblems()
  const readiness = useReadiness()

  const stats = useMemo(() => {
    if (!sessions.data) return null
    const now = new Date()
    const byDay = minutesByDay(sessions.data)
    return { now, heatmap: buildHeatmap(byDay, now), streak: streaks(byDay, now) }
  }, [sessions.data])

  const week = useMemo(
    () =>
      sessions.data && attempts.data && mistakes.data && problems.data
        ? weeklyWrapUp({ sessions: sessions.data, attempts: attempts.data, mistakes: mistakes.data, problems: problems.data }, new Date())
        : null,
    [sessions.data, attempts.data, mistakes.data, problems.data],
  )
  const forecast = useMemo(() => (cards.data ? dueForecast(cards.data, new Date()) : null), [cards.data])
  const chapters = useMemo(() => (attempts.data ? chapterWeakness(attempts.data) : []), [attempts.data])

  const error = [sessions, attempts, cards, mistakes, problems].find((q) => q.isError)?.error

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <BarChart3 className="size-5 text-primary" aria-hidden /> Thống kê
          </h1>
          <p className="text-sm text-muted-foreground">Tính từ phiên tập trung, thẻ ôn, lượt thi và lỗi sai của bạn.</p>
        </div>
        {stats && (
          <dl className="flex gap-4 text-sm">
            <Stat label="Chuỗi hiện tại" value={`${stats.streak.current} ngày`} />
            <Stat label="Chuỗi dài nhất" value={`${stats.streak.longest} ngày`} />
            <Stat label="12 tháng" value={`${Math.round(stats.heatmap.totalMinutes / 60)} giờ`} />
          </dl>
        )}
      </header>

      {error && <p className="text-sm text-destructive">Không tải được dữ liệu: {error.message}</p>}

      <Panel title="Lịch học 12 tháng" hint="Mỗi ô là một ngày, đậm hơn = học lâu hơn">
        {stats ? <StudyHeatmap heatmap={stats.heatmap} /> : <Skeleton className="h-32" />}
      </Panel>

      <Panel title="Độ sẵn sàng đi thi" hint="0,35 × độ phủ chương + 0,40 × thi thử + 0,25 × độ vững thẻ">
        {readiness.data ? <ReadinessPanel items={readiness.data} /> : <Skeleton className="h-40" />}
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Tuần này" hint="Từ thứ Hai">
          {week ? <WeeklyWrapUp thisWeek={week.thisWeek} lastWeek={week.lastWeek} /> : <Skeleton className="h-40" />}
        </Panel>
        <Panel title="Thẻ đến hạn 7 ngày tới" hint={forecast ? `${forecast.reduce((s, d) => s + d.count, 0)} thẻ` : undefined}>
          {forecast ? <DueForecast days={forecast} /> : <Skeleton className="h-32" />}
        </Panel>
      </div>

      <Panel title="Điểm yếu cần xử lý">
        {mistakes.data ? <Weakness chapters={chapters} mistakes={mistakes.data} /> : <Skeleton className="h-24" />}
      </Panel>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-secondary ${className}`} />
}
