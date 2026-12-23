/** Nhãn vở dán trên bìa: tên app, tên chủ vở (bấm để sửa) và học kỳ. */
import { useEffect, useState, type FormEvent } from 'react'
import { useRepository } from './RepositoryProvider'
import { useSessionStore } from './session/sessionStore'
import { currentSemester } from '@/features/report/lib/semesterReport'
import { useProfile, useRenameOwner } from '@/features/subjects/useSubjects'

/** Ghi tên người dùng vừa viết ở màn hình chào vào sổ mới mở. */
function useKeepOwnerName() {
  const pending = useSessionStore((s) => s.pendingOwner)
  const clear = useSessionStore((s) => s.clearPendingOwner)
  const { mutate } = useRenameOwner()
  useEffect(() => {
    if (!pending) return
    mutate(pending)
    clear()
  }, [pending, clear, mutate])
}

export function NotebookLabel() {
  useKeepOwnerName()
  const { mode } = useRepository()
  const profile = useProfile()
  const rename = useRenameOwner()
  const [draft, setDraft] = useState<string | null>(null)
  const name = profile.data?.displayName ?? ''

  const save = (event?: FormEvent) => {
    event?.preventDefault()
    if (draft === null) return
    if (draft.trim() && draft.trim() !== name) rename.mutate(draft)
    setDraft(null)
  }

  return (
    <div className="rounded-sm bg-card p-1 text-card-foreground shadow-sheet">
      <div className="border border-primary/45 px-2.5 pb-1.5 pt-2">
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-5" /> StudyOS
          {mode === 'guest' && <span className="ml-auto text-xs font-medium text-destructive">sổ mẫu</span>}
        </p>
        {draft === null ? (
          <button
            type="button"
            onClick={() => setDraft(name)}
            title="Bấm để sửa tên trên nhãn"
            className="mt-1 flex w-full items-baseline gap-1.5 border-b border-dotted border-edge text-left hover:bg-secondary"
          >
            <span className="shrink-0 text-xs text-muted-foreground">Của:</span>
            <span className="hand truncate text-[0.95rem] leading-8 text-primary">{name || 'viết tên bạn'}</span>
          </button>
        ) : (
          <form onSubmit={save} className="mt-1 flex items-baseline gap-1.5 border-b border-primary">
            <label htmlFor="owner-name" className="shrink-0 text-xs text-muted-foreground">Của:</label>
            <input
              id="owner-name"
              autoFocus
              maxLength={40}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => save()}
              onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
              className="hand w-full min-w-0 bg-transparent text-[0.95rem] leading-8 text-primary outline-none"
            />
          </form>
        )}
        <p className="pt-1 text-xs text-muted-foreground">{currentSemester(new Date()).label}</p>
      </div>
    </div>
  )
}
