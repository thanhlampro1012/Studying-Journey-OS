/** Thời khoá biểu: đọc dòng gõ nhanh, xếp buổi theo ngày, tìm buổi đang học hoặc sắp tới, báo trùng giờ. */
import { LessonSchema, type Lesson, type Subject } from '@/types/domain'
import { cut, findWeekdays, takeSubject, tidy, toLine, weekdayOf } from '@/lib/viLine'

export const DAYS = [
  { day: 1, short: 'T2', name: 'Thứ Hai' },
  { day: 2, short: 'T3', name: 'Thứ Ba' },
  { day: 3, short: 'T4', name: 'Thứ Tư' },
  { day: 4, short: 'T5', name: 'Thứ Năm' },
  { day: 5, short: 'T6', name: 'Thứ Sáu' },
  { day: 6, short: 'T7', name: 'Thứ Bảy' },
  { day: 7, short: 'CN', name: 'Chủ nhật' },
] as const

type SubjectWithLessons = Pick<Subject, 'id' | 'name' | 'code' | 'colorHex' | 'lessons'>

export interface PlacedLesson<T extends SubjectWithLessons = SubjectWithLessons> {
  subject: T
  lesson: Lesson
  /** Vị trí trong `subject.lessons`, dùng khi xoá. */
  index: number
}

export const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
/** 07:30 -> 7h30, 13:00 -> 13h. */
export const spoken = (time: string): string => `${Number(time.slice(0, 2))}h${time.slice(3) === '00' ? '' : time.slice(3)}`

export function allLessons<T extends SubjectWithLessons>(subjects: readonly T[]): PlacedLesson<T>[] {
  return subjects
    .flatMap((subject) => (subject.lessons ?? []).map((lesson, index) => ({ subject, lesson, index })))
    .sort((a, b) => a.lesson.day - b.lesson.day || a.lesson.start.localeCompare(b.lesson.start))
}

export const lessonsOn = <T extends SubjectWithLessons>(subjects: readonly T[], day: number): PlacedLesson<T>[] =>
  allLessons(subjects).filter((x) => x.lesson.day === day)

/** Buổi đang học, không có thì buổi gần nhất sắp tới trong 7 ngày. */
export function nextLesson<T extends SubjectWithLessons>(subjects: readonly T[], now: Date): (PlacedLesson<T> & { inDays: number; ongoing: boolean }) | null {
  const minute = now.getHours() * 60 + now.getMinutes()
  const today = weekdayOf(now)
  for (let inDays = 0; inDays <= 7; inDays++) {
    const day = ((today - 1 + inDays) % 7) + 1
    const hit = lessonsOn(subjects, day).find((x) => (inDays === 0 ? minutesOf(x.lesson.end) > minute : true))
    if (hit) return { ...hit, inDays, ongoing: inDays === 0 && minutesOf(hit.lesson.start) <= minute }
  }
  return null
}

/** Những buổi chồng giờ lên nhau, khoá `subjectId:index`. */
export function clashes(subjects: readonly SubjectWithLessons[]): Set<string> {
  const list = allLessons(subjects)
  const out = new Set<string>()
  list.forEach((a, i) => {
    for (const b of list.slice(i + 1)) {
      if (a.lesson.day !== b.lesson.day || b.lesson.start >= a.lesson.end) continue
      out.add(lessonKey(a)).add(lessonKey(b))
    }
  })
  return out
}
export const lessonKey = (x: Pick<PlacedLesson, 'subject' | 'index'>): string => `${x.subject.id}:${x.index}`

/** Bảng bắt đầu và kết thúc lúc mấy giờ: ít nhất 7h đến 17h, buổi nào sớm hay muộn hơn thì nới ra. */
export function hourSpan(subjects: readonly SubjectWithLessons[]): { from: number; to: number } {
  const list = allLessons(subjects)
  return {
    from: Math.min(7, ...list.map((x) => Math.floor(minutesOf(x.lesson.start) / 60))),
    to: Math.max(17, ...list.map((x) => Math.ceil(minutesOf(x.lesson.end) / 60))),
  }
}

/** Các buổi trong ngày, buổi trùng giờ được chia làn đứng cạnh nhau. */
export function dayLanes<T extends SubjectWithLessons>(subjects: readonly T[], day: number): { placed: PlacedLesson<T>; lane: number; lanes: number }[] {
  const out: { placed: PlacedLesson<T>; lane: number; lanes: number }[] = []
  let group: typeof out = []
  let ends: string[] = []
  const close = () => {
    for (const x of group) x.lanes = ends.length
    out.push(...group)
    group = []
    ends = []
  }
  for (const placed of lessonsOn(subjects, day)) {
    if (ends.every((end) => end <= placed.lesson.start)) close()
    const free = ends.findIndex((end) => end <= placed.lesson.start)
    const lane = free < 0 ? ends.length : free
    ends[lane] = placed.lesson.end
    group.push({ placed, lane, lanes: 1 })
  }
  close()
  return out
}

/** Không ghi giờ tan thì tính một buổi 90 phút. */
export const DEFAULT_LESSON_MINUTES = 90

export interface QuickLesson<T> {
  subject: T | null
  /** Tên môn lạ, để gợi ý tạo môn mới. */
  newName: string
  lessons: Lesson[]
  problem: 'day' | 'time' | null
}

/** "thứ 3, thứ 5 7h-9h30 mạng máy tính phòng B4-302" -> hai buổi học. */
export function readLessonLine<T extends Pick<Subject, 'name' | 'code'>>(text: string, subjects: readonly T[]): QuickLesson<T> | null {
  let line = toLine(text.slice(0, 300))
  if (!line.raw) return null
  const days = [...new Set(findWeekdays(line).map((d) => d.day))].sort()
  for (let d = findWeekdays(line)[0]; d; d = findWeekdays(line)[0]) line = cut(line, d.from, d.to)

  const range = /\b(\d{1,2}) ?(?:h|g|:) ?(\d{2})?(?: ?(?:-|–|den|toi) ?(\d{1,2}) ?(?:h|g|:)? ?(\d{2})?)?(?!\d)/.exec(line.flat)
  let start = -1
  let end = -1
  if (range) {
    start = Number(range[1]) * 60 + Number(range[2] ?? 0)
    end = range[3] ? Number(range[3]) * 60 + Number(range[4] ?? 0) : start + DEFAULT_LESSON_MINUTES
    line = cut(line, range.index, range.index + range[0].length)
  }

  let room = ''
  const named = /\b(?:phong|p\.) ?([a-z0-9][a-z0-9.\-/]*)/.exec(line.flat) ?? /(?<![a-z0-9])([a-z]{1,2}\d*[.\-/]\d{2,4}|[a-z]\d{3,4})(?![a-z0-9])/.exec(line.flat)
  const code = named?.[1]
  if (named && code && !subjects.some((s) => s.code?.toLowerCase() === code)) {
    const to = named.index + named[0].length
    room = line.raw.slice(to - code.length, to).toUpperCase()
    line = cut(line, named.index, to)
  }

  const { subject, rest } = takeSubject(line, subjects)
  const valid = start >= 0 && end <= 24 * 60 - 1 && start < end
  const lessons = valid ? days.flatMap((day) => LessonSchema.safeParse({ day, start: clock(start), end: clock(end), room }).data ?? []) : []
  return { subject, newName: subject ? '' : tidy(rest.raw).slice(0, 120), lessons, problem: days.length === 0 ? 'day' : valid ? null : 'time' }
}
