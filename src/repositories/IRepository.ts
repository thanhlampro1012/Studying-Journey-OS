/**
 * Repository Pattern — "hợp đồng" duy nhất giữa UI và tầng dữ liệu.
 *
 * TẠI SAO: UI (component, hook TanStack Query) chỉ biết `IRepository`, không biết dữ liệu
 * nằm ở IndexedDB (Guest Mode) hay PostgreSQL (Cloud Mode). Đổi chế độ = đổi implementation,
 * không phải sửa một dòng UI nào. Sau này thêm Offline Queue hay API Node.js riêng (v2.0)
 * cũng chỉ là thêm một implementation mới của interface này.
 */
import type {
  AlgoProblem,
  AlgoProblemPatch,
  NewAlgoProblem,
  FocusSession,
  Mistake,
  MistakePatch,
  NewMistake,
  NewFocusSession,
  NewNote,
  NewSubject,
  Note,
  NotePatch,
  Profile,
  Subject,
  SubjectPatch,
  StudyTask,
  TimetableSlot,
} from '@/types/domain'
import type { NewReviewCard, ReviewCard, ReviewResult } from '@/types/cards'
import type { ExamAttempt, ExamBank, NewExamAttempt, NewExamBank } from '@/types/exam'
import type { SearchHit } from '@/types/search'

export type DataMode = 'guest' | 'personal' | 'cloud'

export interface ProfileRepository {
  get(): Promise<Profile | null>
}

export interface SubjectRepository {
  /** Môn học chưa lưu trữ, sắp theo ngày thi gần nhất trước. */
  list(): Promise<Subject[]>
  getById(id: string): Promise<Subject | null>
  create(input: NewSubject): Promise<Subject>
  update(id: string, patch: SubjectPatch): Promise<Subject>
}

export interface NoteRepository {
  /** Mới sửa gần nhất trước. */
  list(filter?: { subjectId?: string }): Promise<Note[]>
  getById(id: string): Promise<Note | null>
  create(input: NewNote): Promise<Note>
  update(id: string, patch: NotePatch): Promise<Note>
  remove(id: string): Promise<void>
}

export interface MistakeRepository {
  /** Mới ghi nhận gần nhất trước. */
  list(filter?: { subjectId?: string }): Promise<Mistake[]>
  create(input: NewMistake, id?: string): Promise<Mistake>
  update(id: string, patch: MistakePatch): Promise<Mistake>
  remove(id: string): Promise<void>
}

export interface AlgoProblemRepository {
  /** Mới thêm gần nhất trước. */
  list(): Promise<AlgoProblem[]>
  create(input: NewAlgoProblem): Promise<AlgoProblem>
  update(id: string, patch: AlgoProblemPatch): Promise<AlgoProblem>
  remove(id: string): Promise<void>
  /** Đồng bộ hàng loạt (Codeforces): bài đã có (cùng platform + externalId) được gộp, bài mới được thêm. */
  upsertMany(
    inputs: NewAlgoProblem[],
    codeforces?: { handle: string; syncedAt: string; submissions: number },
  ): Promise<{ added: number; updated: number }>
}

export interface FocusSessionRepository {
  create(input: NewFocusSession): Promise<FocusSession>
  /** Các phiên gần nhất, mới nhất trước. */
  listRecent(limit: number): Promise<FocusSession[]>
  /** Mọi phiên bắt đầu từ mốc `sinceIso` trở đi, cũ nhất trước (dùng cho heatmap / thống kê). */
  listSince(sinceIso: string): Promise<FocusSession[]>
}

export interface CardRepository {
  /** Mới tạo gần nhất trước. sourceRefId: lọc thẻ sinh ra từ một tài liệu / lỗi sai cụ thể. */
  list(filter?: { subjectId?: string; sourceRefId?: string }): Promise<ReviewCard[]>
  /** Số thẻ đến hạn ôn tại thời điểm `at`. */
  countDue(at: Date): Promise<number>
  /** Thẻ đến hạn (nextReviewAt <= at), hạn sớm nhất trước. */
  listDue(query: { at: Date; limit: number; subjectId?: string }): Promise<ReviewCard[]>
  create(input: NewReviewCard): Promise<ReviewCard>
  /** Lưu kết quả một lần ôn (trạng thái SM-2 mới do `lib/sm2.ts` tính). */
  saveReview(id: string, result: ReviewResult): Promise<ReviewCard>
  remove(id: string): Promise<void>
}

export interface ExamRepository {
  /** Đề mới tạo/nhập gần nhất trước. */
  listBanks(): Promise<ExamBank[]>
  getBank(id: string): Promise<ExamBank | null>
  createBank(input: NewExamBank, bankId?: string): Promise<ExamBank>
  /** Xóa đề; lượt thi cũ vẫn còn nhờ snapshot riêng. */
  updateBank(id: string, input: NewExamBank): Promise<ExamBank>
  removeBank(id: string): Promise<void>
  saveAttempt(input: NewExamAttempt, attemptId?: string): Promise<ExamAttempt>
  /** Repository có outbox lưu cả lượt thi và các lỗi sai trong một lần ghi. */
  enqueueSubmission?(attempt: ExamAttempt, mistakes: Mistake[]): Promise<ExamAttempt>
  getAttempt(id: string): Promise<ExamAttempt | null>
  /** Mới nhất trước. */
  listAttempts(filter?: { bankId?: string; subjectId?: string; limit?: number }): Promise<ExamAttempt[]>
}

export interface SearchRepository {
  /** Tìm toàn workspace (ghi chú, lỗi sai, thẻ, môn) cho Ctrl+K, điểm cao trước. */
  query(text: string, limit?: number): Promise<SearchHit[]>
}

export interface TaskRepository {
  list(): Promise<StudyTask[]>
  save(task: StudyTask, isNew: boolean): Promise<void>
  remove(id: string): Promise<void>
}

export interface TimetableRepository {
  list(): Promise<TimetableSlot[]>
  save(slot: TimetableSlot, isNew: boolean): Promise<void>
  saveMany(slots: TimetableSlot[]): Promise<void>
  remove(id: string): Promise<void>
}

export interface IRepository {
  readonly tasks: TaskRepository
  readonly timetable: TimetableRepository
  readonly mode: DataMode
  readonly profile: ProfileRepository
  readonly subjects: SubjectRepository
  readonly notes: NoteRepository
  readonly mistakes: MistakeRepository
  readonly algoProblems: AlgoProblemRepository
  readonly focusSessions: FocusSessionRepository
  readonly cards: CardRepository
  readonly exams: ExamRepository
  readonly search: SearchRepository
}

/**
 * Lỗi nghiệp vụ dùng chung để UI phân biệt "không tìm thấy" với lỗi mạng/hệ thống.
 * KHÔNG đặt tên `NotFoundError`: đó là tên DOMException chuẩn của IndexedDB, Dexie sẽ tự
 * đổi mọi lỗi mang tên này thành `Dexie.NotFoundError` -> mất `instanceof` (đã gặp trong test).
 */
export class EntityNotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} "${id}" không tồn tại`)
    this.name = 'EntityNotFoundError'
  }
}

/** Sắp môn theo ngày thi gần nhất; môn chưa có lịch thi xuống cuối. Dùng chung cho mọi repo. */
export function compareByExamDate(a: Subject, b: Subject): number {
  if (a.examDate === b.examDate) return a.name.localeCompare(b.name, 'vi')
  if (a.examDate === null) return 1
  if (b.examDate === null) return -1
  return a.examDate.localeCompare(b.examDate)
}
