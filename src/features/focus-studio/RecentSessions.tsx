/** Các buổi vừa học, viết thành dòng như sổ đầu bài. */
import { useSubjects } from '@/features/subjects/useSubjects'
import { useRecentFocusSessions } from './useFocusSessions'

const dayMs = 86_400_000
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** "Hôm nay 20h15", "Hôm qua 7h", "18/12 21h05". */
export function sessionTime(iso: string, now: Date): string {
  const d = new Date(iso)
  const days = Math.round((midnight(now) - midnight(d)) / dayMs)
  const day = days === 0 ? 'Hôm nay' : days === 1 ? 'Hôm qua' : `${d.getDate()}/${d.getMonth() + 1}`
  return `${day} ${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`
}

export function RecentSessions() {
  const sessions = useRecentFocusSessions(8)
  const subjects = useSubjects()
  const subjectName = (id: string | null) => subjects.data?.find((s) => s.id === id)?.name
  const now = new Date()

  return (
    <section className="mt-8" aria-labelledby="recent-title">
      <h2 id="recent-title" className="text-lg font-bold">Các buổi gần đây</h2>
      {sessions.isSuccess && sessions.data.length === 0 && (
        <p className="mt-2 text-sm text-muted-foreground">Chưa có buổi nào. Học xong một buổi, bạn ghi lại đã làm gì và nó sẽ nằm ở đây.</p>
      )}
      <ol className="mt-2 border-t border-foreground/50">
        {sessions.data?.map((s) => (
          <li key={s.id} className="grid grid-cols-1 gap-x-4 border-b border-border bg-card px-3 py-2 text-sm sm:grid-cols-[9rem_1fr_5rem]">
            <time className="text-muted-foreground tabular-nums" dateTime={s.startedAt}>{sessionTime(s.startedAt, now)}</time>
            <div className="min-w-0">
              <p className="font-semibold">{subjectName(s.subjectId) ?? 'Không ghi môn'}</p>
              {s.microLogDone && <p className="[overflow-wrap:anywhere]">{s.microLogDone}</p>}
              {s.microLogNext && <p className="text-muted-foreground [overflow-wrap:anywhere]">Hẹn: {s.microLogNext}</p>}
            </div>
            <span className="tabular-nums sm:text-right">{s.actualMinutes} phút</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
