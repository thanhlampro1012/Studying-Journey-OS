/**
 * IndexedDB cho Guest/Demo Mode (Dexie.js).
 * Chuỗi index trong `stores()` chỉ khai báo khóa chính + cột cần truy vấn,
 * KHÔNG phải toàn bộ cột — Dexie lưu nguyên object.
 * Đổi cấu trúc index => tăng số version và thêm `.version(n)` mới (không sửa version cũ).
 */
import Dexie, { type EntityTable } from 'dexie'
import type { ReviewCard } from '@/types/cards'
import type { ExamAttempt, ExamBank } from '@/types/exam'
import type { AlgoProblem, FocusSession, Mistake, Note, Profile, Subject, StudyTask, TimetableSlot } from '@/types/domain'

export interface MetaEntry {
  key: string
  value: string
}

/** Profile là bản ghi đơn lẻ -> lưu với khóa cố định 'me'. */
export interface ProfileRecord extends Profile {
  key: 'me'
}

export class StudyOSGuestDb extends Dexie {
  tasks!: EntityTable<StudyTask, 'id'>
  timetableSlots!: EntityTable<TimetableSlot, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>
  profile!: EntityTable<ProfileRecord, 'key'>
  subjects!: EntityTable<Subject, 'id'>
  notes!: EntityTable<Note, 'id'>
  mistakes!: EntityTable<Mistake, 'id'>
  algoProblems!: EntityTable<AlgoProblem, 'id'>
  focusSessions!: EntityTable<FocusSession, 'id'>
  cards!: EntityTable<ReviewCard, 'id'>
  examBanks!: EntityTable<ExamBank, 'id'>
  examAttempts!: EntityTable<ExamAttempt, 'id'>

  constructor(name = 'studyos-guest') {
    super(name)
    this.version(1).stores({
      meta: 'key',
      profile: 'key',
      subjects: 'id, examDate, isArchived',
      notes: 'id, subjectId, title',
      mistakes: 'id, subjectId, mastered',
      algoProblems: 'id, status',
    })
    // v2 (Chặng 1): nhật ký phiên tập trung. Chỉ khai báo bảng mới, Dexie tự giữ dữ liệu cũ.
    this.version(2).stores({
      focusSessions: 'id, startedAt, subjectId',
    })
    // v3 (Chặng 2): ghi chú có updatedAt (sắp xếp + phát hiện xung đột ở Chặng 4).
    // upgrade() chạy MỘT lần trên máy đã có dữ liệu cũ, bổ sung trường còn thiếu.
    this.version(3)
      .stores({ notes: 'id, subjectId, title, updatedAt' })
      .upgrade((tx) =>
        tx
          .table<Note, string>('notes')
          .toCollection()
          .modify((note) => {
            note.updatedAt ??= '2026-12-01T08:00:00.000Z'
          }),
      )
    // v4 (Chặng 2): thẻ ôn tập SM-2 (Quick Capture). nextReviewAt để đếm/lấy thẻ đến hạn nhanh.
    this.version(4).stores({ cards: 'id, subjectId, nextReviewAt, sourceRefId' })
    // v5 (Chặng 3): lỗi sai có createdAt (sắp xếp) + sourceAttemptId (lỗi sinh từ bài thi thử)
    this.version(5)
      .stores({ mistakes: 'id, subjectId, mastered, createdAt' })
      .upgrade((tx) =>
        tx
          .table<Mistake, string>('mistakes')
          .toCollection()
          .modify((m) => {
            m.createdAt ??= '2026-11-25T08:00:00.000Z'
            m.sourceAttemptId ??= null
          }),
      )
    // v6 (Chặng 3): ngân hàng đề thi thử + lượt thi (snapshot bất biến)
    this.version(6).stores({ examBanks: 'id, subjectId, createdAt', examAttempts: 'id, bankId, subjectId, completedAt' })
    // v7 (Chặng 3): Algo Tracker có Snippet Vault, ngày AC, số lần sai; index để upsert bài từ Codeforces
    this.version(7)
      .stores({ algoProblems: 'id, status, [platform+externalId], createdAt' })
      .upgrade((tx) =>
        tx
          .table<AlgoProblem, string>('algoProblems')
          .toCollection()
          .modify((p) => {
            p.url ??= null
            p.snippetCode ??= null
            p.notesMd ??= null
            p.wrongAttempts ??= 0
            p.solvedAt ??= null
            p.createdAt ??= '2026-11-20T08:00:00.000Z'
          }),
      )
    this.version(8).stores({ tasks: 'id, subjectId, dueDate' })
    this.version(9).stores({ timetableSlots: 'id, subjectId, dayOfWeek, startTime' })
  }
}

let singleton: StudyOSGuestDb | null = null

/** Một kết nối IndexedDB duy nhất cho cả app (mở nhiều kết nối gây khóa khi nâng version). */
export function getGuestDb(): StudyOSGuestDb {
  singleton ??= new StudyOSGuestDb()
  return singleton
}
