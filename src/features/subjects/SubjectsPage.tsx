/** Bàn học: trang vở hôm nay ở trên, vở các môn ở dưới. */
import { useMemo, useState } from 'react'
import { BlankPage, button } from '@/components/paper'
import type { Subject } from '@/types/domain'
import { useAllMistakes, useReadiness } from '@/features/analytics/useAnalytics'
import { OldShelf } from './OldShelf'
import { QuickSubjects } from './QuickSubjects'
import { SubjectCard } from './SubjectCard'
import { SubjectFormDialog } from './SubjectFormDialog'
import { SubjectTasks } from './SubjectTasks'
import { Today } from './Today'
import { useSubjects, useUpdateSubject } from './useSubjects'
import { useTaskList } from './useTasks'

/** null = đóng, 'new' = thêm môn, Subject = sửa môn đó. */
type DialogState = null | 'new' | Subject

export function SubjectsPage() {
  const subjects = useSubjects()
  const tasks = useTaskList()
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
  const list = subjects.data ?? []

  return (
    <div className="mx-auto max-w-5xl">
      {subjects.isSuccess && list.length > 0 && <Today subjects={list} tasks={tasks.data ?? []} now={now} />}
      {tasks.isError && <p role="alert" className="mt-4 text-sm text-destructive">Không tải được đầu việc: {tasks.error.message}</p>}
      {subjects.isError && <p role="alert" className="text-sm text-destructive">Không tải được môn học: {subjects.error.message}</p>}
      {subjects.isPending && <div className="h-72 animate-pulse bg-card" aria-busy />}

      {subjects.isSuccess && list.length === 0 && (
        <BlankPage level="h1" title="Trang đầu tiên" action={<button type="button" onClick={() => setDialog('new')} className={button.quiet}>Điền kỹ từng môn</button>}>
          <p>Kỳ này bạn học những môn nào? Viết một lượt, mỗi môn cách nhau dấu phẩy.</p>
          <QuickSubjects />
        </BlankPage>
      )}

      {list.length > 0 && (
        <section className="@container mt-9" aria-labelledby="shelf-title">
          <header className="mb-10 flex flex-wrap items-center justify-between gap-3">
            <h2 id="shelf-title" className="hand text-2xl text-primary">Vở các môn</h2>
            <button type="button" onClick={() => setDialog('new')} className={button.plain}>Thêm môn</button>
          </header>
          <div className="stagger grid grid-cols-1 gap-x-5 gap-y-10 @4xl:grid-cols-2">
            {list.map((subject) => (
              <div key={subject.id} id={`subject-${subject.id}`} className="scroll-mt-10">
                <SubjectCard
                  subject={subject}
                  openMistakes={openBySubject.get(subject.id) ?? 0}
                  now={now}
                  readiness={readiness.data?.find((r) => r.subject.id === subject.id)?.readiness}
                  onEdit={() => setDialog(subject)}
                  onCompleteChapter={() => update.mutate({ id: subject.id, patch: { completedChapters: subject.completedChapters + 1 } })}
                >
                  <SubjectTasks subject={subject} tasks={(tasks.data ?? []).filter((t) => t.subjectId === subject.id)} />
                </SubjectCard>
              </div>
            ))}
          </div>
        </section>
      )}

      {subjects.isSuccess && <OldShelf />}
      {dialog !== null && <SubjectFormDialog subject={dialog === 'new' ? null : dialog} colorIndex={list.length} onClose={() => setDialog(null)} />}
    </div>
  )
}
