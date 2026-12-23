/** Kể lại học kỳ bằng vài câu, chỉ nhắc tới những gì có làm. Hàm thuần. */
import { formatDuration } from '@/features/analytics/lib/wrapupCard'
import { scoreOutOfTen } from '@/features/exam/lib/teacherNote'
import type { SemesterReport } from './semesterReport'

export function reportStory(t: SemesterReport['totals']): string[] {
  return [
    t.sessions
      ? `Tự học ${t.activeDays} ngày, tổng ${formatDuration(t.minutes)} qua ${t.sessions} buổi.${t.longestStreak > 1 ? ` Dài nhất học liền ${t.longestStreak} ngày.` : ''}`
      : 'Chưa có buổi tự học nào.',
    t.exams ? `Làm ${t.exams} đề thi thử${t.avgScore === null ? '' : `, trung bình ${scoreOutOfTen(t.avgScore)} điểm`}.` : '',
    t.mistakesLogged ? `Ghi lại ${t.mistakesLogged} lỗi sai${t.mistakesMastered ? `, sửa xong ${t.mistakesMastered}` : ', chưa sửa lỗi nào'}.` : '',
    t.cards ? `Trong hộp có ${t.cards} thẻ ôn${t.matureCards ? `, ${t.matureCards} thẻ đã nhớ lâu` : ''}.` : '',
    t.solved ? `Giải ${t.solved} bài thuật toán.` : '',
  ].filter(Boolean)
}
