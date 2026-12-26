/**
 * Logic thuần cho Thời khóa biểu tuần (Thứ 2 = 1 .. Chủ nhật = 7).
 * Dùng cho trang Thời khóa biểu và thẻ "Tiết tiếp theo" trong mục Hôm nay.
 */
import type { TimetableSlot } from '@/types/domain'

export const WEEKDAYS = [
  { day: 1, short: 'T2', label: 'Thứ 2' },
  { day: 2, short: 'T3', label: 'Thứ 3' },
  { day: 3, short: 'T4', label: 'Thứ 4' },
  { day: 4, short: 'T5', label: 'Thứ 5' },
  { day: 5, short: 'T6', label: 'Thứ 6' },
  { day: 6, short: 'T7', label: 'Thứ 7' },
  { day: 7, short: 'CN', label: 'Chủ nhật' },
] as const

export function weekdayLabel(dayOfWeek: number): string {
  return WEEKDAYS.find((w) => w.day === dayOfWeek)?.label ?? `Thứ ${dayOfWeek + 1}`
}

/** Chuyển Date.getDay() (0 = CN .. 6 = T7) sang chuẩn ISO (1 = T2 .. 7 = CN). */
export function jsDayToIsoDay(jsDay: number): number {
  return jsDay === 0 ? 7 : jsDay
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

export function sortTimetableSlots(slots: readonly TimetableSlot[]): TimetableSlot[] {
  return [...slots].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title, 'vi'),
  )
}

export interface NextClassSlot {
  slot: TimetableSlot
  status: 'ongoing' | 'today' | 'upcoming'
  /** Số phút cho tới lúc bắt đầu (0 nếu đang diễn ra). */
  startsInMinutes: number
  /** Số ngày tính từ hôm nay (0 = hôm nay, 1 = ngày mai, ...). */
  dayOffset: number
}

/** Tìm tiết đang diễn ra hoặc tiết sắp tới gần nhất tính từ thời điểm `now`. */
export function findNextClassSlot(slots: readonly TimetableSlot[], now: Date): NextClassSlot | null {
  if (slots.length === 0) return null
  const sorted = sortTimetableSlots(slots)
  const todayIso = jsDayToIsoDay(now.getDay())
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  const todaySlots = sorted.filter((s) => s.dayOfWeek === todayIso)
  const ongoing = todaySlots.find((s) => timeToMinutes(s.startTime) <= nowMinutes && nowMinutes < timeToMinutes(s.endTime))
  if (ongoing) return { slot: ongoing, status: 'ongoing', startsInMinutes: 0, dayOffset: 0 }

  const laterToday = todaySlots.find((s) => timeToMinutes(s.startTime) > nowMinutes)
  if (laterToday) {
    return {
      slot: laterToday,
      status: 'today',
      startsInMinutes: timeToMinutes(laterToday.startTime) - nowMinutes,
      dayOffset: 0,
    }
  }

  for (let offset = 1; offset <= 7; offset++) {
    const targetDay = ((todayIso - 1 + offset) % 7) + 1
    const candidate = sorted.find((s) => s.dayOfWeek === targetDay)
    if (candidate) {
      const startsInMinutes = offset * 1440 - nowMinutes + timeToMinutes(candidate.startTime)
      return { slot: candidate, status: 'upcoming', startsInMinutes, dayOffset: offset }
    }
  }

  return null
}

export function formatNextClassLabel(next: NextClassSlot): string {
  if (next.status === 'ongoing') return 'Đang diễn ra'
  if (next.status === 'today') {
    const h = Math.floor(next.startsInMinutes / 60)
    const m = next.startsInMinutes % 60
    if (h === 0) return `Còn ${m} phút`
    return m === 0 ? `Còn ${h} giờ` : `Còn ${h}g ${m}p`
  }
  if (next.dayOffset === 1) return `Ngày mai · ${next.slot.startTime}`
  return `${weekdayLabel(next.slot.dayOfWeek)} · ${next.slot.startTime}`
}
