/**
 * Thời khóa biểu tuần kiểu Graphite (Thứ 2 – Chủ nhật):
 * - Thêm / sửa / xóa tiết học, gắn môn để thừa hưởng màu nhấn & mở nhanh Split Reader + Focus Studio.
 * - Nhập lịch `.ics` từ cổng đào tạo / Google Calendar.
 */
import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { BookOpenText, CalendarDays, Download, FileUp, MapPin, Plus } from 'lucide-react'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { useSubjects } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import type { TimetableSlot } from '@/types/domain'
import { exportIcsTimetable } from './lib/icsExporter'
import { parseIcsTimetable } from './lib/icsParser'
import { WEEKDAYS, jsDayToIsoDay, sortTimetableSlots } from './lib/timetable'
import { TimetableSlotDialog } from './TimetableSlotDialog'
import { useTimetable, useTimetableActions } from './useTimetable'

type DialogState = null | { slot: TimetableSlot | null; day: number }

export default function TimetablePage() {
  const navigate = useNavigate()
  const timetable = useTimetable()
  const subjects = useSubjects()
  const docs = useLocalDocuments()
  const actions = useTimetableActions()
  const fileRef = useRef<HTMLInputElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; lines: string[] } | null>(null)

  const todayIso = jsDayToIsoDay(new Date().getDay())
  const allSubjects = subjects.data ?? []
  const subjectById = new Map(allSubjects.map((s) => [s.id, s]))
  const slots = sortTimetableSlots(timetable.data ?? [])

  const importIcs = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setNotice(null)
    try {
      const text = await file.text()
      const parsed = parseIcsTimetable(text, allSubjects)
      if (parsed.slots.length === 0) {
        setNotice({
          tone: 'error',
          lines: parsed.warnings.length ? parsed.warnings : ['Không tìm thấy tiết học hợp lệ trong file .ics.'],
        })
        return
      }
      const existingKeys = new Set(slots.map((s) => `${s.dayOfWeek}|${s.startTime}|${s.endTime}|${s.title.toLowerCase()}`))
      const fresh = parsed.slots.filter((s) => !existingKeys.has(`${s.dayOfWeek}|${s.startTime}|${s.endTime}|${s.title.toLowerCase()}`))
      if (fresh.length === 0) {
        setNotice({ tone: 'ok', lines: ['Mọi tiết học trong file .ics đã có trong thời khóa biểu.'] })
        return
      }
      await actions.saveMany.mutateAsync(fresh)
      setNotice({
        tone: 'ok',
        lines: [`Đã nhập ${fresh.length} tiết học từ "${file.name}".`, ...parsed.warnings.slice(0, 3)],
      })
    } catch (err) {
      setNotice({ tone: 'error', lines: [err instanceof Error ? err.message : 'Không đọc được file .ics.'] })
    }
  }

  const exportIcs = () => {
    if (slots.length === 0) {
      setNotice({ tone: 'error', lines: ['Thời khóa biểu chưa có tiết học nào để xuất.'] })
      return
    }
    const content = exportIcsTimetable(slots, allSubjects)
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'studyos-timetable.ics'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    setNotice({ tone: 'ok', lines: [`Đã xuất ${slots.length} tiết học ra tệp studyos-timetable.ics.`] })
  }

  const launchSlot = (slot: TimetableSlot) => {
    const focus = useFocusStore.getState()
    if (slot.subjectId) focus.setSubject(slot.subjectId)
    if (focus.timer.status === 'idle') focus.start()
    const doc = slot.subjectId ? docs.data?.find((d) => d.subjectId === slot.subjectId) : null
    if (doc) void navigate(`/reader?doc=${encodeURIComponent(doc.id)}`)
    else if (slot.subjectId) void navigate(`/reader?subject=${encodeURIComponent(slot.subjectId)}`)
    else void navigate('/reader')
  }

  return (
    <section className="mx-auto max-w-6xl">
      <header className="mb-5 flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <CalendarDays className="size-5 text-primary" aria-hidden /> Thời khóa biểu tuần
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Quản lý lịch học Thứ 2 – Chủ nhật, nhập nhanh lịch trường (.ics) và mở thẳng Split Reader + Focus Studio.
          </p>
        </div>
        <input ref={fileRef} type="file" accept=".ics,text/calendar" className="sr-only" onChange={(e) => void importIcs(e)} aria-label="Nhập file lịch .ics" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={actions.saveMany.isPending}
          className="pressable flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50"
        >
          <FileUp className="size-4" aria-hidden /> Nhập .ics
        </button>
        <button
          type="button"
          onClick={exportIcs}
          disabled={slots.length === 0}
          className="pressable flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50"
        >
          <Download className="size-4" aria-hidden /> Xuất .ics
        </button>
        <button
          type="button"
          onClick={() => setDialog({ slot: null, day: todayIso })}
          className="pressable flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" aria-hidden /> Thêm tiết
        </button>
      </header>

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'mb-4 rounded-lg border px-3 py-2 text-sm',
            notice.tone === 'error' ? 'border-destructive/40 bg-destructive/5 text-destructive' : 'border-primary/40 bg-primary/5',
          )}
        >
          {notice.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      {timetable.isPending && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7" aria-busy>
          {WEEKDAYS.map((w) => (
            <div key={w.day} className="h-56 animate-pulse rounded-xl bg-card" />
          ))}
        </div>
      )}

      {timetable.isError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          Không tải được thời khóa biểu: {timetable.error.message}
        </p>
      )}

      {timetable.isSuccess && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {WEEKDAYS.map((weekday) => {
            const daySlots = slots.filter((s) => s.dayOfWeek === weekday.day)
            const isToday = weekday.day === todayIso
            return (
              <div
                key={weekday.day}
                className={cn(
                  'flex min-h-48 flex-col rounded-xl border bg-card p-3',
                  isToday ? 'border-primary/50 ring-1 ring-primary/20' : 'border-border',
                )}
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2">
                  <h2 className="text-sm font-semibold">
                    {weekday.label}
                    {isToday && <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">Hôm nay</span>}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setDialog({ slot: null, day: weekday.day })}
                    aria-label={`Thêm tiết vào ${weekday.label}`}
                    className="press-icon rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>

                {daySlots.length === 0 ? (
                  <p className="my-auto py-4 text-center text-xs text-muted-foreground/70">Trống</p>
                ) : (
                  <ul className="space-y-2">
                    {daySlots.map((slot) => {
                      const subj = slot.subjectId ? subjectById.get(slot.subjectId) : undefined
                      return (
                        <li
                          key={slot.id}
                          className="group relative overflow-hidden rounded-lg border border-border bg-background p-2.5 text-xs transition-colors hover:border-primary/40"
                        >
                          <span
                            aria-hidden
                            className="absolute inset-y-0 left-0 w-1"
                            style={{ backgroundColor: subj?.colorHex ?? 'var(--primary)' }}
                          />
                          <button
                            type="button"
                            onClick={() => setDialog({ slot, day: slot.dayOfWeek })}
                            className="block w-full pl-1.5 text-left"
                          >
                            <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                              {slot.startTime}–{slot.endTime}
                            </p>
                            <p className="mt-0.5 font-medium text-foreground [overflow-wrap:anywhere]">{slot.title}</p>
                            {slot.room && (
                              <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                                <MapPin className="size-3 shrink-0" aria-hidden />
                                <span className="truncate">{slot.room}</span>
                              </p>
                            )}
                            {slot.note && <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground/80">{slot.note}</p>}
                          </button>
                          <div className="mt-2 flex items-center justify-end border-t border-border/60 pt-1.5 pl-1.5">
                            <button
                              type="button"
                              onClick={() => launchSlot(slot)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                              title="Mở Split Reader + Focus Studio cho tiết học này"
                            >
                              <BookOpenText className="size-3" aria-hidden /> Vào học
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      )}

      {dialog !== null && (
        <TimetableSlotDialog
          slot={dialog.slot}
          defaultDay={dialog.day}
          subjects={allSubjects}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
