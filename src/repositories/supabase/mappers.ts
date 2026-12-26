/**
 * Map dòng PostgreSQL (snake_case) <-> domain (camelCase).
 * Dữ liệu từ mạng là "không tin cậy": luôn parse bằng Zod trước khi đưa lên UI,
 * nên nếu schema DB lệch với code ta nhận lỗi rõ ràng thay vì `undefined` âm thầm.
 */
import { z } from 'zod'
import {
  AlgoProblemSchema,
  FocusSessionSchema,
  MistakeSchema,
  NoteSchema,
  ProfileSchema,
  StudyPresetSchema,
  SubjectSchema,
  TimetableSlotSchema,
  type NewFocusSession,
  type NewSubject,
  type SubjectPatch,
  type TimetableSlot,
} from '@/types/domain'

export const SubjectRowSchema = z
  .object({
    id: z.string(),
    code: z.string().nullable(),
    name: z.string(),
    color_hex: z.string(),
    exam_date: z.string().nullable(),
    target_chapters: z.number(),
    completed_chapters: z.number(),
    xp: z.number(),
    is_archived: z.boolean(),
    drive_folder_id: z.string().nullable(),
  })
  .transform((r) =>
    SubjectSchema.parse({
      id: r.id,
      code: r.code,
      name: r.name,
      colorHex: r.color_hex,
      examDate: r.exam_date,
      targetChapters: r.target_chapters,
      completedChapters: r.completed_chapters,
      xp: r.xp,
      isArchived: r.is_archived,
      driveFolderId: r.drive_folder_id || null,
    }),
  )

export function newSubjectToRow(input: NewSubject, userId: string) {
  return {
    user_id: userId,
    code: input.code,
    name: input.name,
    color_hex: input.colorHex,
    exam_date: input.examDate,
    target_chapters: input.targetChapters,
    completed_chapters: input.completedChapters ?? 0,
    drive_folder_id: input.driveFolderId ?? null,
  }
}

/** Chỉ gửi những cột thực sự thay đổi (PATCH), không ghi đè cả dòng. */
export function subjectPatchToRow(patch: SubjectPatch): Record<string, unknown> {
  const columnOf: Record<keyof SubjectPatch, string> = {
    code: 'code',
    name: 'name',
    colorHex: 'color_hex',
    examDate: 'exam_date',
    targetChapters: 'target_chapters',
    completedChapters: 'completed_chapters',
    xp: 'xp',
    isArchived: 'is_archived',
    driveFolderId: 'drive_folder_id',
  }
  const row: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch)) {
    const column = columnOf[key as keyof SubjectPatch]
    if (column && value !== undefined) row[column] = value
  }
  return row
}

export const ProfileRowSchema = z
  .object({
    display_name: z.string(),
    theme_preference: z.string(),
    streak_count: z.number(),
    streak_freezes: z.number(),
    study_presets_json: z.array(StudyPresetSchema),
  })
  .transform((r) =>
    ProfileSchema.parse({
      displayName: r.display_name,
      themePreference: r.theme_preference,
      streakCount: r.streak_count,
      streakFreezes: r.streak_freezes,
      studyPresets: r.study_presets_json,
    }),
  )

export const NoteRowSchema = z
  .object({
    id: z.string(),
    subject_id: z.string().nullable(),
    title: z.string(),
    content_md: z.string(),
    wiki_links: z.array(z.string()),
    tags: z.array(z.string()),
    updated_at: z.string(),
  })
  .transform((r) =>
    NoteSchema.parse({
      id: r.id,
      subjectId: r.subject_id,
      title: r.title,
      contentMd: r.content_md,
      wikiLinks: r.wiki_links,
      tags: r.tags,
      updatedAt: r.updated_at,
    }),
  )

export const MistakeRowSchema = z
  .object({
    id: z.string(),
    subject_id: z.string().nullable(),
    chapter_tag: z.string(),
    title: z.string(),
    problem_md: z.string(),
    wrong_approach_md: z.string().nullable(),
    correct_solution_md: z.string(),
    root_cause: z.string(),
    mastered: z.boolean(),
    source_attempt_id: z.string().nullable(),
    source_doc_id: z.string().nullable().optional(),
    source_page: z.number().nullable().optional(),
    created_at: z.string(),
  })
  .transform((r) =>
    MistakeSchema.parse({
      id: r.id,
      subjectId: r.subject_id,
      chapterTag: r.chapter_tag,
      title: r.title,
      problemMd: r.problem_md,
      wrongApproachMd: r.wrong_approach_md,
      correctSolutionMd: r.correct_solution_md,
      rootCause: r.root_cause,
      mastered: r.mastered,
      sourceAttemptId: r.source_attempt_id,
      ...(r.source_doc_id !== undefined ? { sourceDocId: r.source_doc_id } : {}),
      ...(r.source_page !== undefined ? { sourcePage: r.source_page } : {}),
      createdAt: r.created_at,
    }),
  )

export const AlgoProblemRowSchema = z
  .object({
    id: z.string(),
    platform: z.string(),
    external_id: z.string().nullable(),
    title: z.string(),
    rating: z.number().nullable(),
    status: z.string(),
    tags: z.array(z.string()),
    time_complexity: z.string().nullable(),
    space_complexity: z.string().nullable(),
    url: z.string().nullable(),
    snippet_code: z.string().nullable(),
    notes_md: z.string().nullable(),
    solved_at: z.string().nullable(),
    created_at: z.string(),
    wrong_attempts: z.number().default(0), // migration 003
  })
  .transform((r) =>
    AlgoProblemSchema.parse({
      id: r.id,
      platform: r.platform,
      externalId: r.external_id,
      title: r.title,
      rating: r.rating,
      status: r.status,
      tags: r.tags,
      timeComplexity: r.time_complexity,
      spaceComplexity: r.space_complexity,
      url: r.url,
      snippetCode: r.snippet_code,
      notesMd: r.notes_md,
      solvedAt: r.solved_at,
      createdAt: r.created_at,
      wrongAttempts: r.wrong_attempts,
    }),
  )

export const FOCUS_SESSION_COLUMNS =
  'id, subject_id, mode, preset_name, planned_minutes, actual_minutes, audio_mix_json, micro_log_done, micro_log_next, started_at, ended_at'

export const FocusSessionRowSchema = z
  .object({
    id: z.string(),
    subject_id: z.string().nullable(),
    mode: z.string(),
    preset_name: z.string().nullable(),
    planned_minutes: z.number(),
    actual_minutes: z.number(),
    // Cột NOT NULL DEFAULT '{}' -> object rỗng nghĩa là "không bật âm thanh"
    audio_mix_json: z.record(z.string(), z.unknown()),
    micro_log_done: z.string().nullable(),
    micro_log_next: z.string().nullable(),
    started_at: z.string(),
    ended_at: z.string(),
  })
  .transform((r) =>
    FocusSessionSchema.parse({
      id: r.id,
      subjectId: r.subject_id,
      mode: r.mode,
      presetName: r.preset_name,
      plannedMinutes: r.planned_minutes,
      actualMinutes: r.actual_minutes,
      audioMix: Object.keys(r.audio_mix_json).length === 0 ? null : r.audio_mix_json,
      microLogDone: r.micro_log_done,
      microLogNext: r.micro_log_next,
      startedAt: r.started_at,
      endedAt: r.ended_at,
    }),
  )

export function newFocusSessionToRow(input: NewFocusSession, userId: string) {
  return {
    user_id: userId,
    subject_id: input.subjectId,
    mode: input.mode,
    preset_name: input.presetName,
    planned_minutes: input.plannedMinutes,
    actual_minutes: input.actualMinutes,
    audio_mix_json: input.audioMix ?? {},
    micro_log_done: input.microLogDone,
    micro_log_next: input.microLogNext,
    started_at: input.startedAt,
    ended_at: input.endedAt,
  }
}

export const TIMETABLE_COLUMNS = 'id, subject_id, title, day_of_week, start_time, end_time, room, note'

export const TimetableSlotRowSchema = z
  .object({
    id: z.string(),
    subject_id: z.string().nullable(),
    title: z.string(),
    day_of_week: z.number(),
    start_time: z.string(),
    end_time: z.string(),
    room: z.string().nullable(),
    note: z.string().nullable(),
  })
  .transform((r) =>
    TimetableSlotSchema.parse({
      id: r.id,
      subjectId: r.subject_id,
      title: r.title,
      dayOfWeek: r.day_of_week,
      startTime: r.start_time,
      endTime: r.end_time,
      room: r.room,
      note: r.note,
    }),
  )

export function timetableSlotToRow(slot: TimetableSlot, ownerId: string) {
  return {
    id: slot.id,
    owner_id: ownerId,
    subject_id: slot.subjectId,
    title: slot.title,
    day_of_week: slot.dayOfWeek,
    start_time: slot.startTime,
    end_time: slot.endTime,
    room: slot.room ?? null,
    note: slot.note ?? null,
  }
}
