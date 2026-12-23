/**
 * Hết giờ học thì hỏi đúng 2 câu ngắn rồi ghi `focus_sessions`.
 * "Không ghi" vẫn lưu buổi học (để đếm số phút), chỉ bỏ trống phần ghi.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { syncFocusTab, useFocusStore } from './focusStore'
import type { FinishedSession } from './focusPersistence'
import { useCreateFocusSession } from './useFocusSessions'

export function MicroLogDialog() {
  const pending = useFocusStore((s) => s.pendingLog)
  const repo = useRepository()
  const queryClient = useQueryClient()
  const seenPending = useRef<FinishedSession | null>(null)
  useEffect(() => {
    const prev = seenPending.current
    seenPending.current = pending
    if (prev && !pending) {
      void queryClient.invalidateQueries({ queryKey: [repo.mode, 'focusSessions'] })
    }
  }, [pending, queryClient, repo.mode])
  const [claimed, setClaimed] = useState<FinishedSession | null>(null)
  useEffect(() => {
    if (!pending) return
    const key = useFocusStore.persist?.getOptions().name
    if (!key || !navigator.locks) {
      setClaimed(pending)
      return
    }
    // Giữ khóa đến lúc lưu hoặc đóng tab. Tab đang chờ chỉ tiếp quản nếu phiên chưa được lưu.
    const controller = new AbortController()
    const { signal } = controller
    void navigator.locks.request(`${key}:log:${pending.sessionId ?? pending.startedAt}`, { signal }, async () => {
      if (signal.aborted) return
      syncFocusTab()
      if (useFocusStore.getState().pendingLog !== pending) return
      setClaimed(pending)
      await new Promise<void>((release) => signal.addEventListener('abort', () => release(), { once: true }))
    }).catch(() => {
      if (!signal.aborted) setClaimed(pending)
    })
    return () => controller.abort()
  }, [pending])
  if (!pending || claimed !== pending) return null
  return <MicroLogForm key={pending.sessionId ?? pending.startedAt} session={pending} />
}

function MicroLogForm({ session }: { session: FinishedSession }) {
  const [done, setDone] = useState('')
  const [next, setNext] = useState('')
  const firstField = useRef<HTMLTextAreaElement>(null)
  const create = useCreateFocusSession()
  const { clearPendingLog, startBreak, config } = useFocusStore.getState()

  useEffect(() => firstField.current?.focus(), [])

  const save = async (withNotes: boolean, thenBreak: boolean) => {
    if (create.isPending) return
    syncFocusTab()
    if (useFocusStore.getState().pendingLog !== session) return
    // Lỗi đã hiện qua `create.isError` -> nuốt rejection để không thành unhandled promise
    const saved = await create.mutateAsync({
      id: session.sessionId,
      subjectId: session.subjectId,
      mode: session.mode,
      presetName: session.presetName,
      plannedMinutes: session.plannedMinutes,
      actualMinutes: session.actualMinutes,
      audioMix: session.audioMix,
      microLogDone: withNotes && done.trim() ? done.trim() : null,
      microLogNext: withNotes && next.trim() ? next.trim() : null,
      startedAt: new Date(session.startedAt).toISOString(),
      endedAt: new Date(session.endedAt).toISOString(),
    }).catch(() => null)
    const current = useFocusStore.getState()
    // Trong lúc chờ lưu, người học có thể đổi tài khoản hoặc mở phiên mới trên máy khác.
    if (!saved || current.pendingLog !== session) return
    clearPendingLog()
    if (thenBreak && current.timer.status === 'finished') startBreak()
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void save(true, session.mode === 'pomodoro')
  }

  return (
    // Bấm Đóng hoặc Esc vẫn lưu số phút đã học, chỉ bỏ trống phần ghi
    <Dialog title={`Tùng tùng tùng! Bạn vừa học ${session.actualMinutes} phút`} onClose={() => void save(false, false)} className="max-w-md">
      <form
        onSubmit={onSubmit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmit(e)
        }}
        className="space-y-4"
      >
        <Field label="Vừa làm được gì?">
          <textarea ref={firstField} rows={2} maxLength={280} value={done} onChange={(e) => setDone(e.target.value)} placeholder="Xong 5 bài VLSM chương 4" className={cn(field, 'resize-none')} />
        </Field>
        <Field label="Buổi sau làm tiếp từ đâu?" hint="Lần tới mở trang Giờ tự học sẽ thấy lại dòng này.">
          <textarea rows={2} maxLength={280} value={next} onChange={(e) => setNext(e.target.value)} placeholder="Bài 6, chia mạng cho 3 phòng" className={cn(field, 'resize-none')} />
        </Field>
        {create.isError && <p role="alert" className="text-sm text-destructive">Chưa lưu được buổi học: {create.error.message}</p>}
        <footer className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" disabled={create.isPending} onClick={() => void save(false, false)} className={button.quiet}>Không ghi</button>
          <button type="submit" disabled={create.isPending} title="Ctrl Enter" className={button.main}>
            {session.mode === 'pomodoro' ? `Lưu rồi ra chơi ${config.breakMinutes} phút` : 'Lưu buổi học'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
