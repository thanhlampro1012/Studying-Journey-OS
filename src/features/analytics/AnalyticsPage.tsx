/** Thống kê: bảng điểm các môn, lịch học một năm, so hai tuần, thẻ sắp đến hạn, chỗ hay sai. Lazy-load. */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { Link } from 'react-router'
import { PageTitle, button } from '@/components/paper'
import { useSubjects } from '@/features/subjects/useSubjects'
import { Block, DueForecast, WeakSpots, WeekTable } from './InsightCards'
import { ReadinessPanel } from './ReadinessPanel'
import { StudyHeatmap } from './StudyHeatmap'
import { buildHeatmap, chapterWeakness, dueForecast, streaks, weeklyWrapUp } from './lib/studyStats'
import { WrapupDialog } from './WrapupDialog'
import { formatDuration, type WrapupInput } from './lib/wrapupCard'
import { useAllAttempts, useAllCards, useAllMistakes, useAllProblems, useReadiness, useStudyMinutes } from './useAnalytics'

export default function AnalyticsPage() {
  const sessions = useStudyMinutes()
  const attempts = useAllAttempts()
  const cards = useAllCards()
  const mistakes = useAllMistakes()
  const problems = useAllProblems()
  const readiness = useReadiness()
  const subjects = useSubjects()
  // ?wrapup=1 -> mở hộp thoại ảnh tổng kết (Ctrl+K dùng đường dẫn này); đóng thì xóa khỏi URL
  const [params, setParams] = useSearchParams()
  const wrapupOpen = params.has('wrapup')
  const setWrapupOpen = (open: boolean) => setParams(open ? { wrapup: '1' } : {}, { replace: true })
  const wrapupInput = useMemo<WrapupInput | null>(
    () =>
      sessions.sessions && attempts.data && mistakes.data && problems.data && cards.data && subjects.data
        ? { sessions: sessions.sessions, attempts: attempts.data, mistakes: mistakes.data, problems: problems.data, cards: cards.data, subjects: subjects.data }
        : null,
    [sessions.sessions, attempts.data, mistakes.data, problems.data, cards.data, subjects.data],
  )

  const stats = useMemo(() => {
    if (!sessions.byDay) return null
    const now = new Date()
    return { now, heatmap: buildHeatmap(sessions.byDay, now), streak: streaks(sessions.byDay, now) }
  }, [sessions.byDay])

  const week = useMemo(
    () =>
      sessions.sessions && attempts.data && mistakes.data && problems.data
        ? weeklyWrapUp({ sessions: sessions.sessions, attempts: attempts.data, mistakes: mistakes.data, problems: problems.data }, new Date())
        : null,
    [sessions.sessions, attempts.data, mistakes.data, problems.data],
  )
  const forecast = useMemo(() => (cards.data ? dueForecast(cards.data, new Date()) : null), [cards.data])
  const chapters = useMemo(() => (attempts.data ? chapterWeakness(attempts.data) : []), [attempts.data])

  const error = sessions.error ?? [attempts, cards, mistakes, problems].find((q) => q.isError)?.error

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <PageTitle
        actions={
          <>
            <button type="button" onClick={() => setWrapupOpen(true)} disabled={!wrapupInput} className={button.main}>Phiếu bé ngoan</button>
            <Link to="/report" className={button.plain}>Báo cáo học kỳ</Link>
          </>
        }
      >
        Thống kê
      </PageTitle>
      {error && <p role="alert" className="text-sm text-destructive">Không tải được dữ liệu: {error.message}</p>}

      <Block title="Bảng điểm các môn">{readiness.data ? <ReadinessPanel items={readiness.data} /> : <Waiting />}</Block>

      <Block title="Một năm tự học">
        {stats ? (
          <>
            <p className="mb-3">
              Học <strong>{stats.heatmap.activeDays} ngày</strong>, tổng <strong>{formatDuration(stats.heatmap.totalMinutes)}</strong>.
              {stats.streak.current > 1 && ` Đang học liền ${stats.streak.current} ngày.`}
              {stats.streak.longest > 1 && ` Dài nhất từng học liền ${stats.streak.longest} ngày.`}
            </p>
            <StudyHeatmap heatmap={stats.heatmap} />
          </>
        ) : <Waiting />}
      </Block>

      <div className="grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2">
        <Block title="Tuần này và tuần trước">{week ? <WeekTable thisWeek={week.thisWeek} lastWeek={week.lastWeek} /> : <Waiting />}</Block>
        <Block title="Thẻ phải ôn bảy ngày tới">{forecast ? <DueForecast days={forecast} /> : <Waiting />}</Block>
      </div>
      {mistakes.data ? <WeakSpots chapters={chapters} mistakes={mistakes.data} /> : <Waiting />}
      {wrapupOpen && wrapupInput && <WrapupDialog input={wrapupInput} onClose={() => setWrapupOpen(false)} />}
    </div>
  )
}

const Waiting = () => <div className="h-32 animate-pulse bg-card" aria-busy />
