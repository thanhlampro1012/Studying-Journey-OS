import { useMemo, useState } from 'react'
import { Flame, Plus, Snowflake } from 'lucide-react'
import type { Subject } from '@/types/domain'
import { useAllMistakes, useReadiness } from '@/features/analytics/useAnalytics'
import { Today, SubjectTasks, useTaskList } from './StudyTasks'
import { SubjectCard } from './SubjectCard'
import { SubjectFormDialog } from './SubjectFormDialog'
import { useProfile, useSubjects, useUpdateSubject } from './useSubjects'

/** null = đóng, 'new' = thêm môn, Subject = sửa môn đó. */
type DialogState = null | 'new' | Subject

export function SubjectsPage() {
  const subjects = useSubjects()
  const tasks = useTaskList()
  const profile = useProfile()
  const update = useUpdateSubject()
  const readiness = useReadiness()
  const mistakes = useAllMistakes()
  const openBySubject = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { subjectId, mastered } of mistakes.data ?? []) {
      if (subjectId && !mastered) counts.set(subjectId, (counts.get(subjectId) ?? 0) + 1)
    }
    return counts
  }, [mistakes.data])
  const [dialog, setDialog] = useState<DialogState>(null)
  const now = new Date()

  return (
    <section className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Chào {profile.data?.displayName ?? 'bạn'} · {now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Môn học học kỳ này</h1>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {profile.data && (
            <>
              <span className="flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5">
                <Flame className="size-4 text-warning" aria-hidden />
                {profile.data.streakCount} ngày liên tiếp
              </span>
              <span className="flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5">
                <Snowflake className="size-4 text-info" aria-hidden />
                {profile.data.streakFreezes} lượt đóng băng
              </span>
            </>
          )}
          <button
            type="button"
            onClick={() => setDialog('new')}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" aria-hidden /> Thêm môn
          </button>
        </div>
      </header>

      {subjects.data && <Today subjects={subjects.data} tasks={tasks.data ?? []} now={now} />}
      {tasks.isError && <p role="alert">Không tải được đầu việc: {tasks.error.message}</p>}
      {subjects.isPending && (
        <div className="grid gap-4 sm:grid-cols-2" aria-busy>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-card" />
          ))}
        </div>
      )}

      {subjects.isError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Không tải được môn học: {subjects.error.message}
        </p>
      )}

      {subjects.isSuccess && subjects.data.length === 0 && (
        <button
          type="button"
          onClick={() => setDialog('new')}
          className="w-full rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground hover:border-primary/50 hover:text-foreground"
        >
          Chưa có môn học nào — bấm để thêm môn đầu tiên.
        </button>
      )}

      {subjects.isSuccess && subjects.data.length > 0 && (
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2">
          {subjects.data.map((subject) => (
            <div key={subject.id} id={`subject-${subject.id}`}>
              <SubjectCard
                subject={subject}
                openMistakes={openBySubject.get(subject.id) ?? 0}
                now={now}
                readiness={readiness.data?.find((r) => r.subject.id === subject.id)?.readiness}
                onEdit={() => setDialog(subject)}
                onCompleteChapter={() =>
                  update.mutate({ id: subject.id, patch: { completedChapters: subject.completedChapters + 1 } })
                }
              />
              <SubjectTasks subject={subject} tasks={(tasks.data ?? []).filter((t) => t.subjectId === subject.id)} />
            </div>
          ))}
        </div>
      )}

      {dialog !== null && (
        <SubjectFormDialog
          subject={dialog === 'new' ? null : dialog}
          colorIndex={subjects.data?.length ?? 0}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
