/** Buổi học nằm trong môn, nên thêm, sửa, xoá đều là cập nhật môn đó. */
import { useCreateSubject, useUpdateSubject } from '@/features/subjects/useSubjects'
import { SUBJECT_COLORS } from '@/features/subjects/lib/subjectForm'
import type { Lesson, Subject } from '@/types/domain'

export function useLessonActions(subjects: readonly Subject[]) {
  const update = useUpdateSubject()
  const create = useCreateSubject()
  const write = (subject: Subject, lessons: Lesson[]) => update.mutateAsync({ id: subject.id, patch: { lessons } })

  return {
    error: update.error ?? create.error,
    busy: update.isPending || create.isPending,
    /** Môn chưa có vở thì mở vở mới rồi mới ghi buổi học. */
    add: async (subject: Subject | null, newName: string, lessons: Lesson[]) => {
      const color = SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length] ?? '#2F5D9B'
      const target = subject ?? (await create.mutateAsync({ name: newName, code: null, colorHex: color, examDate: null, targetChapters: 0, driveFolderId: null }))
      return write(target, [...(target.lessons ?? []), ...lessons])
    },
    replace: (subject: Subject, index: number, lesson: Lesson) => write(subject, (subject.lessons ?? []).map((l, i) => (i === index ? lesson : l))),
    remove: (subject: Subject, index: number) => write(subject, (subject.lessons ?? []).filter((_, i) => i !== index)),
  }
}
