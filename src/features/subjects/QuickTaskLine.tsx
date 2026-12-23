/** Dòng trống cuối danh sách: gõ một câu là thành đầu việc có môn và hạn nộp. */
import { useState, type FormEvent } from 'react'
import { button } from '@/components/paper'
import type { Subject } from '@/types/domain'
import { readTaskLine } from './lib/quickTask'
import { dueLabel } from './lib/today'
import { useTaskActions } from './useTasks'

const isoToday = (now: Date) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

export function QuickTaskLine({ subjects, now }: { subjects: Subject[]; now: Date }) {
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const { save } = useTaskActions()
  const line = readTaskLine(text, subjects, now)
  const subjectId = line?.subjectId ?? chosen
  const dueDate = line?.dueDate ?? isoToday(now)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!line || !subjectId) return
    save.mutate(
      { task: { id: crypto.randomUUID(), subjectId, title: line.title, dueDate, done: false }, isNew: true },
      { onSuccess: () => { setText(''); setChosen(null) } },
    )
  }

  return (
    <form onSubmit={submit}>
      <div className="flex min-h-9 items-center gap-3 focus-within:shadow-[inset_0_-2px_0_var(--primary)]">
        <span className="size-[1.125rem] shrink-0 rounded-[3px] border border-dashed border-edge" aria-hidden />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          aria-label="Viết thêm việc"
          placeholder="Viết thêm: nộp bài lab mạng thứ 6"
          enterKeyHint="done"
          autoComplete="off"
          className="h-9 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </div>
      {line && (
        <div className="animate-fade-in flex flex-wrap items-center gap-x-3 gap-y-2 pb-2 pl-[1.875rem] text-sm" aria-live="polite">
          <span>
            <strong>{line.title}</strong>
            {line.subjectId ? `, ${subjects.find((s) => s.id === line.subjectId)?.name}` : ''}, hạn {dueLabel(dueDate, now)}
          </span>
          {!line.subjectId && (
            <select aria-label="Việc này của môn nào" value={chosen ?? ''} onChange={(e) => setChosen(e.target.value || null)} className="max-w-full rounded-md border bg-card px-2 py-1">
              <option value="">Của môn nào?</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          <button type="submit" disabled={!subjectId || save.isPending} className={button.main}>Ghi vào vở</button>
        </div>
      )}
      {save.isError && <p role="alert" className="text-sm text-destructive">Chưa ghi được: {save.error.message}</p>}
    </form>
  )
}
