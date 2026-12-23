/**
 * Hợp đồng dữ liệu của `contracts/demo_seed_data.json` (Guest/Demo Mode).
 * File JSON là dữ liệu từ bên ngoài code -> luôn validate bằng Zod trước khi nạp vào IndexedDB.
 * Seed được phép thiếu một số trường (vd: `code`, `isArchived`) — ta điền mặc định khi chuẩn hóa.
 */
import { z } from 'zod'
import { ReviewCardSchema, SM2_DEFAULT_EASE, type ReviewCard } from './cards'
import type { ExamAttempt, ExamBank } from './exam'
import {
  AlgoProblemSchema,
  MistakeSchema,
  NoteSchema,
  ProfileSchema,
  SubjectSchema,
  type AlgoProblem,
  type FocusSession,
  type Mistake,
  type Note,
  type Profile,
  type StudyTask,
  type Subject,
} from './domain'

const SeedSubjectSchema = SubjectSchema.extend({
  code: z.string().nullable().default(null),
  isArchived: z.boolean().default(false),
})

/** Ghi chú demo không có updatedAt -> gán một mốc cố định (để seed luôn xác định). */
const SeedNoteSchema = NoteSchema.extend({
  updatedAt: z.iso.datetime({ offset: true }).default('2026-12-01T08:00:00.000Z'),
})

const SeedMistakeSchema = MistakeSchema.extend({
  wrongApproachMd: z.string().nullable().default(null),
  sourceAttemptId: z.string().nullable().default(null),
  createdAt: z.iso.datetime({ offset: true }).default('2026-11-25T08:00:00.000Z'),
})

const SeedAlgoProblemSchema = AlgoProblemSchema.extend({
  externalId: z.string().nullable().default(null),
  url: z.string().nullable().default(null),
  rating: z.number().int().nullable().default(null),
  timeComplexity: z.string().nullable().default(null),
  spaceComplexity: z.string().nullable().default(null),
  snippetCode: z.string().nullable().default(null),
  notesMd: z.string().nullable().default(null),
  wrongAttempts: z.number().int().nonnegative().default(0),
  solvedAt: z.iso.datetime({ offset: true }).nullable().default(null),
  createdAt: z.iso.datetime({ offset: true }).default('2026-11-20T08:00:00.000Z'),
})

/** Thẻ demo: chỉ cần nội dung, trạng thái SM-2 mặc định = thẻ mới đã đến hạn (mốc cố định -> luôn đến hạn). */
const SEED_CARD_TIME = '2026-11-30T08:00:00.000Z'
const SeedCardSchema = ReviewCardSchema.extend({
  sourceType: ReviewCardSchema.shape.sourceType.default('flashcard'),
  sourceRefId: z.string().nullable().default(null),
  sourcePage: z.number().int().positive().nullable().default(null),
  easeFactor: z.number().min(1.3).default(SM2_DEFAULT_EASE),
  intervalDays: z.number().int().nonnegative().default(0),
  repetitions: z.number().int().nonnegative().default(0),
  nextReviewAt: z.iso.datetime({ offset: true }).default(SEED_CARD_TIME),
  lastReviewedAt: z.iso.datetime({ offset: true }).nullable().default(null),
  createdAt: z.iso.datetime({ offset: true }).default(SEED_CARD_TIME),
})

export const DemoSeedSchema = z.object({
  meta: z.object({
    mode: z.literal('guest_demo'),
    version: z.string().min(1),
    studentLabel: z.string(),
  }),
  profile: ProfileSchema,
  subjects: z.array(SeedSubjectSchema),
  notes: z.array(SeedNoteSchema),
  mistakes: z.array(SeedMistakeSchema),
  algoProblems: z.array(SeedAlgoProblemSchema),
  /** Thêm ở Chặng 3 — tùy chọn để seed cũ vẫn hợp lệ. */
  cards: z.array(SeedCardSchema).default([]),
})

/** Kết quả sau khi parse: mọi trường mặc định đã được điền -> đúng kiểu domain. */
export interface DemoSeed {
  version: string
  studentLabel: string
  profile: Profile
  subjects: Subject[]
  notes: Note[]
  mistakes: Mistake[]
  algoProblems: AlgoProblem[]
  cards: ReviewCard[]
  /** Đề demo — sinh từ contracts/sample_deck_networks.json lúc nạp seed (xem repositories/index.ts). */
  examBanks: ExamBank[]
  /** Lịch sử học mẫu (heatmap, Readiness) — sinh tương đối theo ngày mở Demo, xem guest/demoHistory.ts. */
  focusSessions: FocusSession[]
  examAttempts: ExamAttempt[]
  /** Đầu việc mẫu, hạn nộp tính từ ngày mở sổ mẫu. */
  tasks: StudyTask[]
}

/** Validate dữ liệu seed thô (unknown) -> DemoSeed. Ném ZodError nếu sai hợp đồng. */
export function parseDemoSeed(raw: unknown): DemoSeed {
  const seed = DemoSeedSchema.parse(raw)
  return {
    version: seed.meta.version,
    studentLabel: seed.meta.studentLabel,
    profile: seed.profile,
    subjects: seed.subjects,
    notes: seed.notes,
    mistakes: seed.mistakes,
    algoProblems: seed.algoProblems,
    cards: seed.cards,
    examBanks: [],
    focusSessions: [],
    examAttempts: [],
    tasks: [],
  }
}
