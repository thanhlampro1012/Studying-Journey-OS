/**
 * Domain models (camelCase) — kiểu dữ liệu mà UI và mọi Repository dùng chung.
 * Zod schema là "nguồn sự thật": TypeScript type được suy ra từ schema,
 * nên validate runtime và type compile-time không bao giờ lệch nhau.
 * Cột snake_case của PostgreSQL được map sang đây trong `repositories/supabase/mappers.ts`.
 */
import { z } from 'zod'

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Màu phải có dạng #RRGGBB')

export const AudioMixSchema = z.object({
  binauralHz: z.number().nonnegative(),
  binauralGain: z.number().min(0).max(1),
  brownNoiseGain: z.number().min(0).max(1),
  /** Thêm ở Chặng 1 — mặc định 0 để seed/preset cũ vẫn hợp lệ. */
  pinkNoiseGain: z.number().min(0).max(1).default(0),
  rainGain: z.number().min(0).max(1),
})
export type AudioMix = z.infer<typeof AudioMixSchema>

export const StudyPresetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  pomodoroMinutes: z.number().int().positive(),
  breakMinutes: z.number().int().nonnegative(),
  zenMode: z.boolean(),
  audioMix: AudioMixSchema,
})
export type StudyPreset = z.infer<typeof StudyPresetSchema>

export const ThemePreferenceSchema = z.enum(['system', 'light', 'dark', 'warm-dark'])

export const ProfileSchema = z.object({
  displayName: z.string().min(1),
  themePreference: ThemePreferenceSchema,
  streakCount: z.number().int().nonnegative(),
  streakFreezes: z.number().int().nonnegative(),
  studyPresets: z.array(StudyPresetSchema),
})
export type Profile = z.infer<typeof ProfileSchema>

export const TaskSchema = z.object({
  id: z.uuid(), subjectId: z.string().min(1), title: z.string().trim().min(1).max(200),
  dueDate: z.iso.date(), done: z.boolean(),
})
export type StudyTask = z.infer<typeof TaskSchema>

export const SubjectSchema = z.object({
  id: z.string().min(1),
  code: z.string().nullable(),
  name: z.string().min(1),
  colorHex: hexColor,
  /** Ngày thi dạng ISO `YYYY-MM-DD`, null nếu chưa có lịch thi. */
  examDate: z.iso.date().nullable(),
  targetChapters: z.number().int().nonnegative(),
  completedChapters: z.number().int().nonnegative(),
  xp: z.number().int().nonnegative(),
  isArchived: z.boolean(),
  /**
   * ID folder Google Drive chứa tài liệu môn (PDF trong folder, kể cả folder con, tự gắn vào môn khi đồng bộ).
   * Cố ý `.optional()` chứ KHÔNG `.default(null)`: Zod 4 `.partial()` vẫn điền default, patch chỉ đổi tên
   * sẽ xóa mất folder (xem 07_CURRENT_STATE). Dữ liệu cũ / bản sao lưu cũ không có trường này vẫn hợp lệ.
   */
  driveFolderId: z.string().min(1).nullable().optional(),
})
export type Subject = z.infer<typeof SubjectSchema>

/** Dữ liệu người dùng nhập khi tạo môn — id/xp/isArchived do Repository tự sinh. */
export const NewSubjectSchema = SubjectSchema.pick({
  code: true,
  name: true,
  colorHex: true,
  examDate: true,
  targetChapters: true,
  driveFolderId: true,
}).extend({ completedChapters: z.number().int().nonnegative().default(0) })
export type NewSubject = z.input<typeof NewSubjectSchema>

export const SubjectPatchSchema = SubjectSchema.omit({ id: true }).partial()
export type SubjectPatch = z.infer<typeof SubjectPatchSchema>

export const NoteSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().nullable(),
  title: z.string().min(1),
  contentMd: z.string(),
  /** Tự trích từ contentMd khi lưu (xem lib/wikiLinks.ts) — không nhập tay. */
  wikiLinks: z.array(z.string()),
  tags: z.array(z.string()),
  updatedAt: z.iso.datetime({ offset: true }),
})
export type Note = z.infer<typeof NoteSchema>

/** Trường nhập của ghi chú, KHÔNG có default — dùng chung cho tạo mới và patch. */
const noteInputFields = {
  subjectId: z.string().nullable(),
  title: z.string().trim().min(1, 'Ghi chú cần có tiêu đề').max(200),
  contentMd: z.string().max(200_000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
}

export const NewNoteSchema = z.object({
  ...noteInputFields,
  contentMd: noteInputFields.contentMd.default(''),
  tags: noteInputFields.tags.default([]),
})
export type NewNote = z.input<typeof NewNoteSchema>

/**
 * KHÔNG viết NewNoteSchema.partial(): ở Zod 4, .partial() vẫn điền default cho trường vắng mặt
 * -> patch { title } thành { title, contentMd: '', tags: [] } và xóa sạch nội dung (đã có test).
 */
export const NotePatchSchema = z.object(noteInputFields).partial()
export type NotePatch = z.input<typeof NotePatchSchema>

export const RootCauseSchema = z.enum([
  'concept_gap',
  'misread',
  'edge_case',
  'formula_error',
  'time_pressure',
  'complexity_tle',
])

export type RootCause = z.infer<typeof RootCauseSchema>

export const MistakeSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().nullable(),
  /** Lần thi thử sinh ra lỗi này (null = tự ghi tay). */
  sourceAttemptId: z.string().nullable(),
  chapterTag: z.string().min(1),
  title: z.string().min(1),
  problemMd: z.string(),
  wrongApproachMd: z.string().nullable(),
  correctSolutionMd: z.string(),
  rootCause: RootCauseSchema,
  mastered: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
  /** Neo tài liệu PDF + trang bài giảng (Smart PDF-to-Mistake Anchor). */
  sourceDocId: z.string().min(1).nullable().optional(),
  sourcePage: z.number().int().positive().nullable().optional(),
})
export type Mistake = z.infer<typeof MistakeSchema>

/** Chuỗi rỗng / chỉ khoảng trắng -> null (ô "cách làm sai" là tùy chọn). */
const optionalMd = z
  .string()
  .max(20_000)
  .nullable()
  .transform((v) => (v && v.trim() ? v : null))

const mistakeInputFields = {
  subjectId: z.string().nullable(),
  chapterTag: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1, 'Lỗi sai cần có tiêu đề').max(200),
  problemMd: z.string().trim().min(1, 'Mô tả đề bài / tình huống').max(20_000),
  wrongApproachMd: optionalMd,
  correctSolutionMd: z.string().trim().min(1, 'Ghi lại cách làm đúng').max(20_000),
  rootCause: RootCauseSchema,
  sourceDocId: z.string().min(1).nullable().optional(),
  sourcePage: z.number().int().positive().nullable().optional(),
}

export const NewMistakeSchema = z.object({
  ...mistakeInputFields,
  chapterTag: mistakeInputFields.chapterTag.default('General'),
  wrongApproachMd: optionalMd.default(null),
  rootCause: RootCauseSchema.default('concept_gap'),
  sourceAttemptId: z.string().nullable().default(null),
})
export type NewMistake = z.input<typeof NewMistakeSchema>

/** Không dùng NewMistakeSchema.partial() (Zod 4 vẫn điền default — xem NotePatchSchema). */
export const MistakePatchSchema = z.object({ ...mistakeInputFields, mastered: z.boolean() }).partial()
export type MistakePatch = z.input<typeof MistakePatchSchema>

export const AlgoPlatformSchema = z.enum(['codeforces', 'spoj', 'leetcode', 'atcoder', 'kattis', 'custom'])
export type AlgoPlatform = z.infer<typeof AlgoPlatformSchema>
export const AlgoStatusSchema = z.enum(['todo', 'attempted', 'solved', 'needs_review'])
export type AlgoStatus = z.infer<typeof AlgoStatusSchema>

export const AlgoProblemSchema = z.object({
  id: z.string().min(1),
  platform: AlgoPlatformSchema,
  /** Ví dụ: CF-1899C. Cùng (platform, externalId) = cùng một bài (UNIQUE trong DB). */
  externalId: z.string().nullable(),
  title: z.string().min(1),
  url: z.string().nullable(),
  rating: z.number().int().nullable(),
  status: AlgoStatusSchema,
  tags: z.array(z.string()),
  timeComplexity: z.string().nullable(),
  spaceComplexity: z.string().nullable(),
  /** Snippet Vault: template code của lời giải. */
  snippetCode: z.string().nullable(),
  notesMd: z.string().nullable(),
  /** Số lần nộp sai trước khi AC (đồng bộ từ Codeforces) — dùng để gợi ý giải lại. */
  wrongAttempts: z.number().int().nonnegative(),
  solvedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
})
export type AlgoProblem = z.infer<typeof AlgoProblemSchema>

const nullableText = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .transform((v) => (v && v.trim() ? v.trim() : null))

const algoInputFields = {
  platform: AlgoPlatformSchema,
  externalId: nullableText(40),
  title: z.string().trim().min(1, 'Bài cần có tên').max(200),
  url: z.union([z.url(), z.literal(''), z.null()]).transform((v) => v || null),
  rating: z.number().int().min(0).max(5000).nullable(),
  status: AlgoStatusSchema,
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  timeComplexity: nullableText(60),
  spaceComplexity: nullableText(60),
  snippetCode: nullableText(50_000),
  notesMd: nullableText(20_000),
  wrongAttempts: z.number().int().nonnegative(),
  solvedAt: z.iso.datetime({ offset: true }).nullable(),
}

export const NewAlgoProblemSchema = z.object({
  ...algoInputFields,
  platform: AlgoPlatformSchema.default('custom'),
  externalId: algoInputFields.externalId.default(null),
  url: algoInputFields.url.default(null),
  rating: algoInputFields.rating.default(null),
  status: AlgoStatusSchema.default('todo'),
  tags: algoInputFields.tags.default([]),
  timeComplexity: algoInputFields.timeComplexity.default(null),
  spaceComplexity: algoInputFields.spaceComplexity.default(null),
  snippetCode: algoInputFields.snippetCode.default(null),
  notesMd: algoInputFields.notesMd.default(null),
  wrongAttempts: algoInputFields.wrongAttempts.default(0),
  solvedAt: algoInputFields.solvedAt.default(null),
})
export type NewAlgoProblem = z.input<typeof NewAlgoProblemSchema>

/** Không dùng .partial() trên schema có default (Zod 4 vẫn điền default — xem NotePatchSchema). */
export const AlgoProblemPatchSchema = z.object(algoInputFields).partial()
export type AlgoProblemPatch = z.input<typeof AlgoProblemPatchSchema>

/** Một phiên Pomodoro/Flowtime đã kết thúc — map tới bảng `focus_sessions`. */
export const FocusSessionSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().nullable(),
  mode: z.enum(['pomodoro', 'flowtime']),
  presetName: z.string().nullable(),
  plannedMinutes: z.number().int().nonnegative(),
  actualMinutes: z.number().int().nonnegative(),
  audioMix: AudioMixSchema.nullable(),
  /** Session Micro-Log: "Vừa hoàn thành gì?" */
  microLogDone: z.string().trim().max(280).nullable(),
  /** Session Micro-Log: "Phiên sau làm tiếp từ đâu?" */
  microLogNext: z.string().trim().max(280).nullable(),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }),
})
export type FocusSession = z.infer<typeof FocusSessionSchema>

export const NewFocusSessionSchema = FocusSessionSchema.extend({ id: z.uuid().optional() })
export type NewFocusSession = z.input<typeof NewFocusSessionSchema>

const hhmm = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Giờ phải có dạng HH:MM')

/** Một tiết học trong thời khóa biểu tuần (Thứ 2 = 1 .. Chủ nhật = 7). */
export const TimetableSlotSchema = z
  .object({
    id: z.string().min(1),
    subjectId: z.string().nullable(),
    title: z.string().trim().min(1, 'Cần có tên môn / tiết học').max(140),
    dayOfWeek: z.number().int().min(1).max(7),
    startTime: hhmm,
    endTime: hhmm,
    room: nullableText(80).optional(),
    note: nullableText(280).optional(),
  })
  .refine((s) => s.endTime > s.startTime, {
    message: 'Giờ kết thúc phải sau giờ bắt đầu',
    path: ['endTime'],
  })
export type TimetableSlot = z.infer<typeof TimetableSlotSchema>
