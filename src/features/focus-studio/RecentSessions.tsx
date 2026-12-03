import { History } from 'lucide-react'
import { useSubjects } from '@/features/subjects/useSubjects'
import { useRecentFocusSessions } from './useFocusSessions'

const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
})

export function RecentSessions() {
  const sessions = useRecentFocusSessions(8)
  const subjects = useSubjects()
  const subjectName = (id: string | null) => subjects.data?.find((s) => s.id === id)?.name

  return (
    <section className="rounded-xl border border-border bg-card p-5" aria-labelledby="recent-title">
      <h2 id="recent-title" className="flex items-center gap-2 font-semibold">
        <History className="size-5 text-primary" aria-hidden /> Phiên gần đây
      </h2>
      {sessions.isSuccess && sessions.data.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          Chưa có phiên nào. Bấm <strong>Bắt đầu</strong> trên Focus Dock để mở hàng!
        </p>
      )}
      <ol className="mt-3 divide-y divide-border">
        {sessions.data?.map((s) => (
          <li key={s.id} className="py-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="font-medium">
                {s.actualMinutes} phút · {subjectName(s.subjectId) ?? 'Không gắn môn'}
              </span>
              <time className="shrink-0 text-xs text-muted-foreground" dateTime={s.startedAt}>
                {timeFormat.format(new Date(s.startedAt))}
              </time>
            </div>
            {s.microLogDone && <p className="mt-1 text-muted-foreground">Đã làm: {s.microLogDone}</p>}
            {s.microLogNext && <p className="text-muted-foreground">Tiếp theo: {s.microLogNext}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}
