/** Hộp thoại thêm / sửa một tiết học trong Thời khóa biểu tuần (Graphite). */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Trash2, X } from 'lucide-react'
import { TimetableSlotSchema, type Subject, type TimetableSlot } from '@/types/domain'
import { WEEKDAYS } from './lib/timetable'
import { useTimetableActions } from './useTimetable'

interface Props {
  slot: TimetableSlot | null
  defaultDay?: number
  subjects: Subject[]
  onClose: () => void
}

const inputClass =
  'mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

export function TimetableSlotDialog({ slot, defaultDay = 1, subjects, onClose }: Props) {
  const { save, remove } = useTimetableActions()
  const [subjectId, setSubjectId] = useState(slot?.subjectId ?? '')
  const [title, setTitle] = useState(slot?.title ?? '')
  const [dayOfWeek, setDayOfWeek] = useState(slot?.dayOfWeek ?? defaultDay)
  const [startTime, setStartTime] = useState(slot?.startTime ?? '07:30')
  const [endTime, setEndTime] = useState(slot?.endTime ?? '09:30')
  const [room, setRoom] = useState(slot?.room ?? '')
  const [note, setNote] = useState(slot?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => titleRef.current?.focus(), [])

  const onSubjectChange = (nextId: string) => {
    setSubjectId(nextId)
    if (!title.trim() && nextId) {
      const matched = subjects.find((s) => s.id === nextId)
      if (matched) setTitle(matched.name)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const parsed = TimetableSlotSchema.safeParse({
      id: slot?.id ?? crypto.randomUUID(),
      subjectId: subjectId || null,
      title,
      dayOfWeek,
      startTime,
      endTime,
      room: room || null,
      note: note || null,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Thông tin tiết học chưa hợp lệ.')
      return
    }
    try {
      await save.mutateAsync({ slot: parsed.data, isNew: slot === null })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được tiết học.')
    }
  }

  const onDelete = async () => {
    if (!slot || !window.confirm(`Xóa tiết "${slot.title}" khỏi thời khóa biểu?`)) return
    try {
      await remove.mutateAsync(slot.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xóa được tiết học.')
    }
  }

  const busy = save.isPending || remove.isPending

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4"
      onMouseDown={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="timetable-dialog-title"
        onSubmit={(e) => void submit(e)}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <header className="flex items-center justify-between">
          <h2 id="timetable-dialog-title" className="text-base font-semibold">
            {slot ? 'Sửa tiết học' : 'Thêm tiết học'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-md p-1 text-muted-foreground hover:bg-secondary">
            <X className="size-4" />
          </button>
        </header>

        <fieldset disabled={busy} className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            Gắn môn học <span className="font-normal text-muted-foreground">(để mở nhanh Split Reader + Focus)</span>
            <select value={subjectId} onChange={(e) => onSubjectChange(e.target.value)} className={inputClass}>
              <option value="">Không gắn môn</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code ? `${s.code} · ${s.name}` : s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium">
            Tên môn / tiết học
            <input ref={titleRef} required maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Cấu trúc dữ liệu & Giải thuật" className={inputClass} />
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium">
              Thứ
              <select value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))} className={inputClass}>
                {WEEKDAYS.map((w) => (
                  <option key={w.day} value={w.day}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Bắt đầu
              <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm font-medium">
              Kết thúc
              <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputClass} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Phòng học <span className="font-normal text-muted-foreground">(tùy chọn)</span>
              <input maxLength={80} value={room} onChange={(e) => setRoom(e.target.value)} placeholder="VD: B4-201, Lab C1" className={inputClass} />
            </label>
            <label className="block text-sm font-medium">
              Ghi chú ngắn <span className="font-normal text-muted-foreground">(tùy chọn)</span>
              <input maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Mang laptop, nộp lab" className={inputClass} />
            </label>
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}

        <footer className="mt-5 flex items-center gap-2">
          {slot && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onDelete()}
              className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" aria-hidden /> Xóa
            </button>
          )}
          <button type="button" disabled={busy} onClick={onClose} className="ml-auto rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary">
            Hủy
          </button>
          <button type="submit" disabled={busy} className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            {save.isPending ? 'Đang lưu…' : slot ? 'Lưu thay đổi' : 'Thêm tiết'}
          </button>
        </footer>
      </form>
    </div>
  )
}
