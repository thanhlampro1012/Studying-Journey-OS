/** Chọn việc nên làm hôm nay từ môn học và đầu việc. Hàm thuần. */
import type { StudyTask, Subject } from '@/types/domain'
import { computeDailyPace } from './dailyPacer'
import { daysUntilExam } from './examCountdown'

export interface TodayPlan {
  /** Đầu việc trễ hạn hoặc đến hạn trong 7 ngày, gần nhất trước. */
  tasks: { task: StudyTask; subject: Subject; daysLeft: number }[]
  /** Chương nên học hôm nay. */
  chapters: { subject: Subject; chapter: number }[]
  /** Môn thi trong 7 ngày tới. */
  exams: { subject: Subject; daysLeft: number }[]
}

/** Môn nào cần từ 1 chương mỗi ngày thì luôn nhắc. Còn lại chỉ nhắc vài môn gấp nhất, đỡ thành danh sách dài ngày nào cũng y nguyên. */
export const CHAPTER_SUGGESTIONS = 2

export function planToday(subjects: readonly Subject[], tasks: readonly StudyTask[], now: Date): TodayPlan {
  const byId = new Map(subjects.map((s) => [s.id, s]))
  const paced = subjects
    .map((subject) => ({ subject, pace: computeDailyPace(subject, now) }))
    .filter((x) => x.pace.todayTarget > 0)
    .sort((a, b) => b.pace.chaptersPerDay - a.pace.chaptersPerDay)
  return {
    tasks: tasks
      .flatMap((task) => {
        const subject = byId.get(task.subjectId)
        const daysLeft = daysUntilExam(task.dueDate, now)
        return subject && !task.done && daysLeft <= 7 ? [{ task, subject, daysLeft }] : []
      })
      .sort((a, b) => a.daysLeft - b.daysLeft),
    chapters: paced
      .filter((x, i) => x.pace.chaptersPerDay >= 1 || i < CHAPTER_SUGGESTIONS)
      .map(({ subject }) => ({ subject, chapter: subject.completedChapters + 1 })),
    exams: subjects
      .flatMap((subject) => {
        const daysLeft = subject.examDate ? daysUntilExam(subject.examDate, now) : -1
        return daysLeft >= 0 && daysLeft <= 7 ? [{ subject, daysLeft }] : []
      })
      .sort((a, b) => a.daysLeft - b.daysLeft),
  }
}

const DAY_NAMES = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy']
const localDate = (iso: string) => new Date(`${iso}T00:00:00`)

/** "trễ 2 ngày", "hôm nay", "mai", "thứ Sáu 25/12". */
export function dueLabel(iso: string, now: Date): string {
  const days = daysUntilExam(iso, now)
  if (days < 0) return `trễ ${-days} ngày`
  if (days === 0) return 'hôm nay'
  if (days === 1) return 'mai'
  const date = localDate(iso)
  const dm = `${date.getDate()}/${date.getMonth() + 1}${date.getFullYear() === now.getFullYear() ? '' : `/${date.getFullYear()}`}`
  return days < 7 ? `${DAY_NAMES[date.getDay()]} ${dm}` : dm
}

/** Dòng đầu trang vở: "Thứ Ba, ngày 22 tháng 12 năm 2026". */
export function pageDate(now: Date): string {
  const name = DAY_NAMES[now.getDay()] ?? ''
  return `${name[0]?.toUpperCase()}${name.slice(1)}, ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`
}
