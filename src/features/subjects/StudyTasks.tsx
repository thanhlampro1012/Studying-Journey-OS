import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import { useDueCount } from '@/features/review/useReview'
import type { StudyTask, Subject } from '@/types/domain'
import { computeDailyPace } from './lib/dailyPacer'
import { daysUntilExam } from './lib/examCountdown'

export function useTaskList() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'tasks'], queryFn: () => repo.tasks.list() })
}

function deadline(date: string, now: Date) {
  const n = daysUntilExam(date, now)
  if (n < 0) return `Trễ ${-n} ngày`
  return n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : new Date(date + 'T00:00:00').toLocaleDateString('vi-VN')
}

export function Today({ subjects, tasks, now }: { subjects: Subject[]; tasks: StudyTask[]; now: Date }) {
  const due = useDueCount()
  const active = new Map(subjects.map((s) => [s.id, s]))
  const upcoming = tasks.filter((t) => !t.done && active.has(t.subjectId) && daysUntilExam(t.dueDate, now) <= 7)
  const studying = subjects.filter((s) => s.examDate && daysUntilExam(s.examDate, now) >= 0 &&
    (daysUntilExam(s.examDate, now) <= 7 || computeDailyPace(s, now).todayTarget > 0))
  if (!subjects.length && !due.data) return null
  return <section className="mb-5 space-y-2 rounded-xl border border-border bg-card p-4" aria-label="Hôm nay">
    <h2 className="font-semibold">Hôm nay</h2>
    {due.data ? <Link className="inline-block text-sm text-primary underline" to="/review">Ôn {due.data} thẻ đến hạn</Link> : null}
    <ul className="space-y-1 text-sm">{upcoming.map((t) => <li key={t.id}>
      <a href={`#task-${t.id}`} onClick={() => document.getElementById(`tasks-${t.subjectId}`)?.setAttribute('open', '')}>
        {deadline(t.dueDate, now)} · {t.title} · {active.get(t.subjectId)?.name}
      </a>
    </li>)}
    {studying.map((s) => {
      const count = computeDailyPace(s, now).todayTarget
      return <li key={s.id}><a href={`#subject-${s.id}`}>{s.name} · {count ? `Học ${count} chương` : 'Ôn thi'} · thi {deadline(s.examDate ?? '', now).toLowerCase()}</a></li>
    })}</ul>
    {!upcoming.length && !studying.length && !due.data && <p className="text-sm text-muted-foreground">Chưa có việc đến hạn trong tuần.</p>}
  </section>
}

export function SubjectTasks({ subject, tasks }: { subject: Subject; tasks: StudyTask[] }) {
  const repo = useRepository()
  const client = useQueryClient()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: [repo.mode, 'tasks'] })
  const save = useMutation({ mutationFn: (task: StudyTask) => repo.tasks.save(task, !tasks.some((t) => t.id === task.id)), onSuccess: refresh })
  const remove = useMutation({ mutationFn: (id: string) => repo.tasks.remove(id), onSuccess: refresh })
  const clear = () => { setEditing(null); setTitle(''); setDate('') }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    save.mutate({ id: editing ?? crypto.randomUUID(), subjectId: subject.id, title: title.trim(), dueDate: date,
      done: tasks.find((t) => t.id === editing)?.done ?? false }, { onSuccess: clear })
  }
  return <details id={`tasks-${subject.id}`} className="mt-1 rounded-lg border border-border bg-card p-3 text-sm">
    <summary className="cursor-pointer font-medium">Đầu việc · {tasks.filter((t) => !t.done).length} chưa xong</summary>
    <fieldset disabled={save.isPending || remove.isPending} className="mt-3 space-y-3">
      <ul className="space-y-2">{tasks.map((t) => <li id={`task-${t.id}`} key={t.id} className="flex flex-wrap items-center gap-2">
        <label className="flex-1"><input type="checkbox" checked={save.isPending && save.variables.id === t.id ? save.variables.done : t.done} onChange={() => save.mutate({ ...t, done: !t.done })} /> {t.title}</label>
        <time dateTime={t.dueDate}>{deadline(t.dueDate, new Date())}</time>
        <button onClick={() => { setEditing(t.id); setTitle(t.title); setDate(t.dueDate) }}>Sửa</button>
        <button onClick={() => { if (window.confirm(`Xóa “${t.title}”?`)) remove.mutate(t.id, { onSuccess: () => { if (editing === t.id) clear() } }) }}>Xóa</button>
      </li>)}</ul>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <label className="grow">Tên việc<input className="block w-full rounded border border-border bg-background p-2" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Hạn nộp<input className="block rounded border border-border bg-background p-2" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <button className="rounded bg-secondary px-3 py-2">{editing ? 'Lưu việc' : 'Thêm việc'}</button>
        {editing && <button type="button" onClick={clear}>Hủy</button>}
      </form>
    </fieldset>
    {(save.error || remove.error) && <p role="alert">{(save.error ?? remove.error)?.message}</p>}
  </details>
}
