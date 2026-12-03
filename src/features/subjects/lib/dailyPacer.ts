/**
 * Daily Pacer — chia đều số chương còn lại cho số ngày học còn lại trước kỳ thi.
 *
 * Không lưu kế hoạch: mỗi ngày tính lại từ trạng thái hiện tại, nên lỡ nghỉ 1 hôm thì
 * phần thiếu tự dàn đều sang các ngày sau (không dồn cục), và không bao giờ lệch dữ liệu.
 * Chừa `reviewDays` ngày cuối trước thi để ôn tổng (không học chương mới).
 */
import type { Subject } from '@/types/domain'
import { daysUntilExam } from './examCountdown'

export const DEFAULT_REVIEW_DAYS = 2
/** Trên ngưỡng này (chương/ngày) coi là quá tải -> cảnh báo. */
export const HEAVY_LOAD_PER_DAY = 1.5

export type PaceStatus =
  | 'no_exam' // chưa có lịch thi
  | 'past' // đã thi
  | 'done' // học xong mọi chương
  | 'review' // đã vào giai đoạn ôn tổng
  | 'on_track' // nhịp bình thường
  | 'heavy' // phải học > HEAVY_LOAD_PER_DAY chương/ngày

export interface DailyPace {
  status: PaceStatus
  chaptersLeft: number
  /** Số ngày còn được học chương mới (tính cả hôm nay). */
  studyDaysLeft: number
  /** Nhịp trung bình cần giữ (có thể lẻ, vd 0.4 = 2 chương mỗi 5 ngày). */
  chaptersPerDay: number
  /** Định mức gợi ý cho hôm nay (số nguyên, ≥ 1 nếu còn chương). */
  todayTarget: number
}

type PaceInput = Pick<Subject, 'examDate' | 'targetChapters' | 'completedChapters'>

export function computeDailyPace(subject: PaceInput, now: Date, reviewDays = DEFAULT_REVIEW_DAYS): DailyPace {
  const chaptersLeft = Math.max(0, subject.targetChapters - subject.completedChapters)
  const base = { chaptersLeft, studyDaysLeft: 0, chaptersPerDay: 0, todayTarget: 0 }

  if (subject.examDate === null) return { ...base, status: chaptersLeft === 0 ? 'done' : 'no_exam' }
  const daysLeft = daysUntilExam(subject.examDate, now)
  if (daysLeft < 0) return { ...base, status: 'past' }
  if (chaptersLeft === 0) return { ...base, status: 'done' }

  // Hôm nay tính là 1 ngày học (nếu còn trước giai đoạn ôn); ngày thi không tính.
  const studyDaysLeft = Math.max(0, daysLeft - Math.max(0, reviewDays))
  if (studyDaysLeft === 0) {
    // Đã vào giai đoạn ôn mà vẫn còn chương: dồn hết vào hôm nay (cảnh báo nặng)
    return { status: 'review', chaptersLeft, studyDaysLeft, chaptersPerDay: chaptersLeft, todayTarget: chaptersLeft }
  }
  const chaptersPerDay = chaptersLeft / studyDaysLeft
  return {
    status: chaptersPerDay > HEAVY_LOAD_PER_DAY ? 'heavy' : 'on_track',
    chaptersLeft,
    studyDaysLeft,
    chaptersPerDay,
    todayTarget: Math.max(1, Math.ceil(chaptersPerDay - 1e-9)),
  }
}

/** Câu gợi ý ngắn gọn cho thẻ môn học. */
export function paceMessage(pace: DailyPace): string {
  switch (pace.status) {
    case 'no_exam':
      return `Còn ${pace.chaptersLeft} chương · thêm ngày thi để lên lịch`
    case 'past':
      return 'Kỳ thi đã qua'
    case 'done':
      return 'Đã học xong mọi chương — tập trung ôn & thi thử'
    case 'review':
      return `Giai đoạn ôn tổng nhưng còn ${pace.chaptersLeft} chương — ưu tiên phần trọng tâm!`
    case 'on_track':
    case 'heavy': {
      if (pace.chaptersPerDay < 1) {
        const everyDays = Math.max(1, Math.floor(1 / pace.chaptersPerDay))
        return everyDays === 1
          ? 'Hôm nay: 1 chương'
          : `Nhịp: 1 chương mỗi ${everyDays} ngày (${pace.chaptersLeft} chương / ${pace.studyDaysLeft} ngày)`
      }
      const prefix = pace.status === 'heavy' ? 'Quá tải: ' : 'Hôm nay: '
      return `${prefix}${pace.todayTarget} chương (${pace.chaptersLeft} chương / ${pace.studyDaysLeft} ngày)`
    }
  }
}
