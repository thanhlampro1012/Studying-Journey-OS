/** Đầu việc của một môn, gập trong thẻ môn: đánh dấu xong, sửa, xóa, thêm có hạn nộp. */
import { useState, type FormEvent } from 'react'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import type { StudyTask, Subject } from '@/types/domain'
import { dueLabel } from './lib/today'
import { useTaskActions } from './useTasks'

const small = 'rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-secondary'
const field = 'mt-1 block w-full rounded-md border bg-background px-2.5 py-1.5'

export function SubjectTasks({ subject, tasks }: { subject: Subject; tasks: StudyTask[] }) {
  const { save, remove } = useTaskActions()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const clear = () => { setEditing(null); setTitle(''); setDate('') }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const old = tasks.find((t) => t.id === editing)
    save.mutate(
      { task: { id: editing ?? crypto.randomUUID(), subjectId: subject.id, title: title.trim(), dueDate: date, done: old?.done ?? false }, isNew: !old },
      { onSuccess: clear },
    )
  }
  const open = tasks.filter((t) => !t.done).length
  const pending = save.isPending ? save.variables.task : null

  return (
    <details id={`tasks-${subject.id}`} className="mt-3 border-t border-border pt-2 text-sm">
      <summary className="cursor-pointer font-medium">Đầu việc: {open ? `còn ${open}` : tasks.length ? 'xong hết' : 'chưa có'}</summary>
      <fieldset disabled={save.isPending || remove.isPending} className="mt-2 space-y-3">
        <ul>
          {tasks.map((t) => {
            const done = pending?.id === t.id ? pending.done : t.done
            return (
              <li id={`task-${t.id}`} key={t.id} className="flex flex-wrap items-center gap-x-2 border-b border-border py-1">
                <label className="flex min-w-[min(10rem,100%)] flex-1 items-start gap-2">
                  <input type="checkbox" className="mt-0.5 shrink-0" checked={done} onChange={() => save.mutate({ task: { ...t, done: !t.done }, isNew: false })} />
                  <span className={cn('[overflow-wrap:anywhere]', done && 'text-muted-foreground line-through')}>{t.title}</span>
                </label>
                <time dateTime={t.dueDate} className="text-muted-foreground">{dueLabel(t.dueDate, new Date())}</time>
                <button type="button" className={small} onClick={() => { setEditing(t.id); setTitle(t.title); setDate(t.dueDate) }}>Sửa</button>
                <button type="button" className={small} onClick={() => { if (window.confirm(`Xóa “${t.title}”?`)) remove.mutate(t.id, { onSuccess: () => { if (editing === t.id) clear() } }) }}>Xóa</button>
              </li>
            )
          })}
        </ul>
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <label className="min-w-[min(10rem,100%)] grow">Tên việc<input className={field} required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label>Hạn nộp<input className={field} type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button className={button.plain}>{editing ? 'Lưu việc' : 'Thêm việc'}</button>
          {editing && <button type="button" className={small} onClick={clear}>Hủy</button>}
        </form>
      </fieldset>
      {(save.error || remove.error) && <p role="alert" className="mt-2 text-destructive">{(save.error ?? remove.error)?.message}</p>}
    </details>
  )
}
