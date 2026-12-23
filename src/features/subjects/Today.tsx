/** Trang vở của hôm nay: ngày tháng viết tay, việc cần làm, tờ lịch ngày thi, buổi học và tuần này. */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { FlowerStamp } from '@/components/paper'
import { useStudyMinutes } from '@/features/analytics/useAnalytics'
import { dayKey, startOfWeek, streaks } from '@/features/analytics/lib/studyStats'
import { GOOD_WEEK_DAYS, formatDuration } from '@/features/analytics/lib/wrapupCard'
import { useDueCount } from '@/features/review/useReview'
import { DAYS, lessonsOn, nextLesson, spoken } from '@/features/timetable/lib/timetable'
import { cn } from '@/lib/cn'
import { weekdayOf } from '@/lib/viLine'
import type { StudyTask, Subject } from '@/types/domain'
import { QuickTaskLine } from './QuickTaskLine'
import { daysUntilExam } from './lib/examCountdown'
import { dueLabel, pageDate, planToday } from './lib/today'
import { useTaskActions } from './useTasks'
import { useUpdateSubject } from './useSubjects'

interface Props {
  subjects: Subject[]
  tasks: StudyTask[]
  now: Date
}

export function Today({ subjects, tasks, now }: Props) {
  return (
    // @container: chia cột theo bề ngang trang vở, vì khung xem tệp có thể chiếm nửa màn hình
    <section className="@container" aria-label="Hôm nay">
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 @2xl:grid-cols-[minmax(0,1fr)_17.5rem]">
        <TodayPage subjects={subjects} tasks={tasks} now={now} />
        <div className="grid grid-cols-1 content-start gap-5 @lg:grid-cols-2 @2xl:grid-cols-1">
          <NextExam subjects={subjects} now={now} />
          <div className="space-y-5">
            <TodayLessons subjects={subjects} now={now} />
            <ThisWeek now={now} />
          </div>
        </div>
      </div>
    </section>
  )
}

function TodayPage({ subjects, tasks, now }: Props) {
  const due = useDueCount()
  const { save } = useTaskActions()
  const update = useUpdateSubject()
  // Vừa đánh dấu xong thì vẫn để lại trên trang (gạch ngang) tới khi rời trang, lỡ tay còn bỏ dấu được
  const [finished, setFinished] = useState<ReadonlyMap<string, StudyTask>>(new Map())
  const [read, setRead] = useState<ReadonlyMap<string, number>>(new Map())
  const plan = planToday(subjects, tasks, now)
  const name = (id: string) => subjects.find((s) => s.id === id)?.name ?? ''

  const setTask = (task: StudyTask, done: boolean) => {
    save.mutate({ task: { ...task, done }, isNew: false })
    setFinished((old) => { const next = new Map(old); if (done) next.set(task.id, { ...task, done }); else next.delete(task.id); return next })
  }
  const setChapter = (subject: Subject, chapter: number, done: boolean) => {
    update.mutate({ id: subject.id, patch: { completedChapters: done ? chapter : chapter - 1 } })
    setRead((old) => { const next = new Map(old); if (done) next.set(subject.id, chapter); else next.delete(subject.id); return next })
  }
  const chapters = [
    ...[...read].map(([id, chapter]) => ({ subject: subjects.find((s) => s.id === id), chapter, done: true })),
    ...plan.chapters.filter((c) => !read.has(c.subject.id)).map((c) => ({ ...c, done: false })),
  ].sort((a, b) => Number(a.done) - Number(b.done))
  const open = plan.tasks.filter((t) => !finished.has(t.task.id))
  const empty = !due.data && !open.length && !finished.size && !chapters.length && !plan.exams.length

  return (
    <div className="ruled border-l-2 border-margin-line bg-card pb-2 pl-4 pr-4 shadow-sheet sm:pl-6">
      <h1 className="hand text-center text-xl leading-9 text-primary @lg:text-[1.7rem] @lg:leading-[4.5rem]">{pageDate(now)}</h1>
      <ul className="[&>li]:min-h-9">
        {!!due.data && (
          <Line to="/review" action="Ôn">
            Ôn <span className="marker font-semibold">{due.data} thẻ</span> đến hạn
          </Line>
        )}
        {plan.exams.map(({ subject, daysLeft }) => (
          <Line key={`exam-${subject.id}`} to={`/exam?compose=${encodeURIComponent(subject.id)}`} action="Luyện đề">
            <span className="marker font-semibold">Ôn thi {subject.name}</span>, {daysLeft === 0 ? 'thi hôm nay' : `còn ${daysLeft} ngày`}
          </Line>
        ))}
        {open.map(({ task, subject, daysLeft }) => (
          <Tick key={task.id} checked={false} onChange={() => setTask(task, true)} label={task.title}>
            {subject.name}, <span className={cn(daysLeft <= 0 && 'font-semibold text-destructive')}>{dueLabel(task.dueDate, now)}</span>
          </Tick>
        ))}
        {chapters.map(({ subject, chapter, done }) => subject && (
          <Tick key={`chapter-${subject.id}`} checked={done} onChange={() => setChapter(subject, chapter, !done)} label={`Học chương ${chapter}`}>
            {subject.name}
          </Tick>
        ))}
        {[...finished.values()].map((task) => (
          <Tick key={`done-${task.id}`} checked onChange={() => setTask(task, false)} label={task.title}>{name(task.subjectId)}</Tick>
        ))}
        {empty && <li className="leading-9 text-muted-foreground">Hôm nay chưa có việc gì phải làm.</li>}
        {subjects.length > 0 && <li><QuickTaskLine subjects={subjects} now={now} /></li>}
      </ul>
      {save.isError && <p role="alert" className="text-sm text-destructive">Chưa lưu được: {save.error.message}</p>}
    </div>
  )
}

function Line({ to, action, children }: { to: string; action: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="w-[1.125rem] shrink-0 text-center text-destructive" aria-hidden>→</span>
      <Link to={to} className="pressable min-w-0 flex-1 truncate leading-9 hover:text-primary">
        {children}
      </Link>
      <Link to={to} aria-hidden tabIndex={-1} className="text-sm font-semibold text-primary hover:underline">{action}</Link>
    </li>
  )
}

function Tick({ checked, onChange, label, children }: { checked: boolean; onChange: () => void; label: string; children: ReactNode }) {
  return (
    <li>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={checked} onChange={onChange} className="mt-[0.55rem] shrink-0" />
        <span className={cn('min-w-0 flex-1 leading-9 [overflow-wrap:anywhere]', checked && 'text-muted-foreground line-through decoration-primary decoration-2')}>
          {label}
          <span className="ml-2 text-sm text-muted-foreground">{children}</span>
        </span>
      </label>
    </li>
  )
}

/** Tờ lịch bóc treo tường, chỉ vào ngày thi gần nhất. */
function NextExam({ subjects, now }: { subjects: Subject[]; now: Date }) {
  const next = subjects.filter((s) => s.examDate && daysUntilExam(s.examDate, now) >= 0).sort((a, b) => (a.examDate ?? '').localeCompare(b.examDate ?? ''))[0]
  if (!next?.examDate) return null
  const date = new Date(`${next.examDate}T00:00:00`)
  const days = daysUntilExam(next.examDate, now)
  return (
    <a href={`#subject-${next.id}`} className="pressable block self-start border border-border bg-card text-center shadow-sheet">
      <span className="flex items-center justify-between bg-[#c4202e] px-3 py-1 text-sm font-semibold text-white">
        <span>Tháng {date.getMonth() + 1}</span>
        <span>{date.getFullYear()}</span>
      </span>
      <span className="block pt-1 text-[5.25rem] font-extrabold leading-[1.05] tracking-tight text-destructive tabular-nums">{date.getDate()}</span>
      <span className="block text-sm font-semibold">{DAYS[weekdayOf(date) - 1]?.name}</span>
      <span className="mx-4 mb-3 mt-2 block border-t border-dashed border-edge pt-2 text-sm">
        Thi <strong>{next.name}</strong>
        <br />
        {days === 0 ? 'Hôm nay. Làm bài bình tĩnh nhé!' : days === 1 ? 'Mai thi rồi, ngủ sớm nhé' : `còn ${days} ngày nữa`}
      </span>
    </a>
  )
}

function TodayLessons({ subjects, now }: { subjects: Subject[]; now: Date }) {
  const today = lessonsOn(subjects, weekdayOf(now))
  const next = nextLesson(subjects, now)
  if (!next) {
    return subjects.length ? <p className="text-sm"><Link to="/timetable" className="font-semibold text-primary underline underline-offset-4">Ghi thời khoá biểu</Link> để biết hôm nay học gì.</p> : null
  }
  return (
    <div>
      <h2 className="flex items-baseline justify-between text-base font-bold">
        Hôm nay học gì
        <Link to="/timetable" className="text-sm font-medium text-primary hover:underline">Cả tuần</Link>
      </h2>
      {today.length > 0 ? (
        <ul className="mt-1">
          {today.map((x) => {
            const current = next.ongoing && next.subject.id === x.subject.id && next.index === x.index
            return (
              <li key={`${x.subject.id}-${x.index}`} className="flex gap-3 border-b border-border py-1.5 text-sm">
                <span className="w-28 shrink-0 tabular-nums">{spoken(x.lesson.start)} đến {spoken(x.lesson.end)}</span>
                <span className="min-w-0"><span className={cn(current && 'marker font-semibold')}>{x.subject.name}</span>{x.lesson.room && <span className="text-muted-foreground">, {x.lesson.room}</span>}</span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">Hôm nay không có tiết. Buổi tới: {next.inDays === 1 ? 'mai' : DAYS[next.lesson.day - 1]?.name}, {spoken(next.lesson.start)}, {next.subject.name}.</p>
      )}
    </div>
  )
}

/** Bảy ngày trong tuần, ngày nào có học thì được đóng dấu hoa. */
function ThisWeek({ now }: { now: Date }) {
  const { byDay } = useStudyMinutes()
  if (!byDay) return null
  const start = startOfWeek(now)
  const minutes = DAYS.map((_, i) => byDay.get(dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))) ?? 0)
  const days = minutes.filter((m) => m > 0).length
  const total = minutes.reduce((a, b) => a + b, 0)
  const run = streaks(byDay, now).current
  return (
    <div>
      <h2 className="text-base font-bold">Tuần này</h2>
      <ol className="mt-1.5 flex justify-between gap-1">
        {DAYS.map((d, i) => (
          <li key={d.day} className="min-w-0 flex-1 text-center text-xs text-muted-foreground" title={`${d.name}: ${minutes[i] ? formatDuration(minutes[i]) : 'chưa học'}`}>
            <span className={cn('mx-auto mb-0.5 grid aspect-square w-full max-w-8 place-items-center rounded-full border', minutes[i] ? 'border-transparent' : 'border-dashed border-edge')}>
              {!!minutes[i] && <FlowerStamp className="size-full" />}
            </span>
            {d.short}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm">
        {total > 0 ? `Học ${days} ngày, ${formatDuration(total)}.` : 'Chưa có buổi tự học nào.'}
        {run > 1 && ` Đang giữ mạch ${run} ngày liền.`}{' '}
        <Link to="/analytics?wrapup=1" className="font-medium text-primary underline underline-offset-4">{days >= GOOD_WEEK_DAYS ? 'Nhận phiếu bé ngoan' : `Đủ ${GOOD_WEEK_DAYS} ngày có phiếu bé ngoan`}</Link>
      </p>
    </div>
  )
}
