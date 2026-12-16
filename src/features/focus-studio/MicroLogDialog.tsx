/**
 * Session Micro-Log 15 giây: hỏi đúng 2 câu ngắn khi hết phiên focus rồi ghi `focus_sessions`.
 * "Bỏ qua" vẫn lưu phiên (để thống kê phút học), chỉ bỏ trống phần ghi chú.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { NotebookPen } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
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
    <div className="fixed inset-0 z-50 grid place-items-center scrim p-4 ">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="microlog-title"
        onSubmit={onSubmit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmit(e)
        }}
        className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-soft"
      >
        <div className="flex items-center gap-2">
          <NotebookPen className="size-5 text-primary" aria-hidden />
          <h2 id="microlog-title" className="text-lg font-semibold">
            Hoàn thành {session.actualMinutes} phút tập trung
          </h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">15 giây chốt phiên — lần sau vào guồng ngay.</p>

        <label className="mt-5 block text-sm font-medium" htmlFor="microlog-done">
          Vừa hoàn thành gì?
        </label>
        <textarea
          id="microlog-done"
          ref={firstField}
          rows={2}
          maxLength={280}
          value={done}
          onChange={(e) => setDone(e.target.value)}
          placeholder="VD: Xong 5 bài VLSM chương 4"
          className="mt-1.5 w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <label className="mt-4 block text-sm font-medium" htmlFor="microlog-next">
          Phiên sau mở máy làm tiếp từ đâu?
        </label>
        <textarea
          id="microlog-next"
          rows={2}
          maxLength={280}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          placeholder="VD: Bài 6 — subnet cho 3 phòng ban"
          className="mt-1.5 w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />

        {create.isError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Không lưu được phiên: {create.error.message}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={create.isPending}
            onClick={() => void save(false, false)}
            className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary"
          >
            Bỏ qua ghi chú
          </button>
          <button
            type="submit"
            disabled={create.isPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {session.mode === 'pomodoro' ? `Lưu & nghỉ ${config.breakMinutes} phút` : 'Lưu phiên'}
          </button>
        </div>
        <p className="mt-3 text-right text-[11px] text-muted-foreground">Ctrl + Enter để lưu nhanh</p>
      </form>
    </div>
  )
}
