/** Sửa hoặc xoá một buổi học. */
import { useState, type FormEvent } from 'react'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { LessonSchema, type Subject } from '@/types/domain'
import { DAYS, type PlacedLesson } from './lib/timetable'
import type { useLessonActions } from './useLessons'

export function LessonDialog({ placed, actions, onClose }: { placed: PlacedLesson<Subject>; actions: ReturnType<typeof useLessonActions>; onClose: () => void }) {
  const [value, setValue] = useState(placed.lesson)
  const [problem, setProblem] = useState<string>()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = LessonSchema.safeParse({ ...value, room: value.room.trim() })
    if (!parsed.success) return setProblem('Giờ tan phải sau giờ vào.')
    void actions.replace(placed.subject, placed.index, parsed.data).then(onClose, () => undefined)
  }

  return (
    <Dialog title={placed.subject.name} onClose={onClose} className="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Thứ">
          <select className={field} value={value.day} onChange={(e) => setValue({ ...value, day: Number(e.target.value) })}>
            {DAYS.map((d) => <option key={d.day} value={d.day}>{d.name}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Giờ vào"><input type="time" required className={field} value={value.start} onChange={(e) => setValue({ ...value, start: e.target.value })} /></Field>
          <Field label="Giờ tan" error={problem}><input type="time" required className={field} value={value.end} onChange={(e) => { setProblem(undefined); setValue({ ...value, end: e.target.value }) }} /></Field>
        </div>
        <Field label="Phòng"><input maxLength={40} className={field} value={value.room} onChange={(e) => setValue({ ...value, room: e.target.value })} /></Field>
        {actions.error && <p role="alert" className="text-sm text-destructive">Chưa lưu được: {actions.error.message}</p>}
        <footer className="flex items-center justify-between gap-2">
          <button type="button" disabled={actions.busy} onClick={() => void actions.remove(placed.subject, placed.index).then(onClose, () => undefined)} className={button.quiet}>Bỏ buổi này</button>
          <button type="submit" disabled={actions.busy} className={button.main}>Lưu</button>
        </footer>
      </form>
    </Dialog>
  )
}
