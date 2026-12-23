/** Ghi thời khoá biểu bằng một câu: "thứ 3, thứ 5 7h-9h30 mạng máy tính B4-302". */
import { useState, type FormEvent } from 'react'
import { button } from '@/components/paper'
import type { Subject } from '@/types/domain'
import { DAYS, readLessonLine, spoken } from './lib/timetable'
import type { useLessonActions } from './useLessons'

export function LessonLine({ subjects, actions }: { subjects: Subject[]; actions: ReturnType<typeof useLessonActions> }) {
  const [text, setText] = useState('')
  const line = readLessonLine(text, subjects)
  const first = line?.lessons[0]
  const name = line?.subject?.name ?? line?.newName ?? ''
  const missing = !line ? null : line.problem === 'day' ? 'Thêm thứ mấy, ví dụ: thứ 3' : line.problem === 'time' ? 'Thêm giờ học, ví dụ: 7h-9h30' : !name ? 'Thêm tên môn' : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!line || missing) return
    void actions.add(line.subject, line.newName, line.lessons).then(() => setText(''), () => undefined)
  }

  return (
    <form onSubmit={submit} className="ruled mb-6 border-l-2 border-margin-line bg-card pl-4 pr-3 shadow-sheet print:hidden sm:pl-6">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        aria-label="Ghi buổi học"
        placeholder="thứ 3, thứ 5 7h-9h30 giải tích B4-302"
        enterKeyHint="done"
        autoComplete="off"
        className="h-9 w-full bg-transparent text-base outline-none"
      />
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 text-sm" aria-live="polite">
        {!line && <span className="text-muted-foreground">Viết một câu có thứ, giờ, tên môn và phòng. Ghi xong là buổi học nằm vào bảng.</span>}
        {missing && <span className="text-muted-foreground">{missing}</span>}
        {line && !missing && first && (
          <>
            <span>
              <strong>{name}</strong>, {line.lessons.map((l) => DAYS[l.day - 1]?.name.toLocaleLowerCase('vi')).join(' và ')}, {spoken(first.start)} đến {spoken(first.end)}
              {first.room && `, phòng ${first.room}`}
              {!line.subject && <span className="text-muted-foreground"> (mở vở mới cho môn này)</span>}
            </span>
            <button type="submit" disabled={actions.busy} className={button.main}>Ghi vào bảng</button>
          </>
        )}
      </div>
      {actions.error && <p role="alert" className="pb-1 text-sm text-destructive">Chưa ghi được: {actions.error.message}</p>}
    </form>
  )
}
