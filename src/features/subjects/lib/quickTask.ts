/** "nộp bài lab mạng thứ 6" -> { title: 'Nộp bài lab', môn Mạng máy tính, hạn thứ Sáu }. */
import type { Subject } from '@/types/domain'
import { takeDate, takeSubject, tidy, toLine } from '@/lib/viLine'

export interface QuickTask {
  title: string
  /** null = chưa đoán được môn, để người dùng chọn. */
  subjectId: string | null
  dueDate: string | null
}

export function readTaskLine(text: string, subjects: readonly Pick<Subject, 'id' | 'name' | 'code'>[], now: Date): QuickTask | null {
  const line = toLine(text.slice(0, 300))
  if (!line.raw) return null
  const dated = takeDate(line, now)
  const matched = takeSubject(dated.rest, subjects)
  // Chỉ gõ mỗi tên môn thì tên môn chính là việc cần làm
  const title = tidy(matched.rest.raw) || tidy(dated.rest.raw)
  if (!title) return null
  const only = subjects.length === 1 ? subjects[0] : undefined
  return { title: title.slice(0, 200), subjectId: matched.subject?.id ?? only?.id ?? null, dueDate: dated.date }
}
