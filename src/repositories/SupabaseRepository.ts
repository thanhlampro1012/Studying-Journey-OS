/**
 * SupabaseRepository — Cloud Mode, đọc/ghi PostgreSQL qua PostgREST.
 *
 * Bảo mật nằm ở DB chứ không ở đây: mọi bảng bật RLS `auth.uid() = user_id`, nên kể cả khi
 * client gửi truy vấn không có điều kiện user_id, Postgres vẫn chỉ trả về dữ liệu của chính họ.
 * `user_id` vẫn được gửi khi INSERT để thỏa `WITH CHECK` của policy.
 *
 * Chặng 4: lớp này được bọc bởi OfflineRepository (src/sync/) — hàng đợi offline, interface không đổi.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import {
  TaskSchema,
  TimetableSlotSchema,
  NewFocusSessionSchema,
  NewSubjectSchema,
  SubjectPatchSchema,
  type FocusSession,
  type NewFocusSession,
  type NewSubject,
  type Subject,
  type SubjectPatch,
} from '@/types/domain'
import { EntityNotFoundError, compareByExamDate, type AlgoProblemRepository, type CardRepository, type ExamRepository, type IRepository, type MistakeRepository, type NoteRepository, type SearchRepository } from './IRepository'
import {
  FOCUS_SESSION_COLUMNS,
  FocusSessionRowSchema,
  ProfileRowSchema,
  SubjectRowSchema,
  TIMETABLE_COLUMNS,
  TimetableSlotRowSchema,
  newFocusSessionToRow,
  newSubjectToRow,
  subjectPatchToRow,
  timetableSlotToRow,
} from './supabase/mappers'
import { readPages } from './supabase/readPages'
import { createSupabaseAlgo } from './supabase/supabaseAlgo'
import { createSupabaseCards } from './supabase/supabaseCards'
import { createSupabaseExams } from './supabase/supabaseExams'
import { createSupabaseMistakes } from './supabase/supabaseMistakes'
import { createSupabaseNotes } from './supabase/supabaseNotes'
import { createSupabaseSearch } from './supabase/supabaseSearch'
import { SessionChangedError, unwrap } from './supabase/unwrap'

const SUBJECT_COLUMNS =
  'id, code, name, color_hex, exam_date, target_chapters, completed_chapters, xp, is_archived, drive_folder_id'


export class SupabaseRepository implements IRepository {
  readonly mode = 'cloud' as const

  constructor(private readonly client: SupabaseClient, private readonly ownerId: string) {
    this.notes = createSupabaseNotes(client, () => this.requireUserId())
    this.cards = createSupabaseCards(client, () => this.requireUserId())
    this.mistakes = createSupabaseMistakes(client, () => this.requireUserId())
    this.exams = createSupabaseExams(client, () => this.requireUserId())
    this.algoProblems = createSupabaseAlgo(client, () => this.requireUserId())
    this.search = createSupabaseSearch(client)
  }

  /**
   * Lấy user id từ phiên lưu cục bộ (getSession) thay vì hỏi server (getUser): chạy được khi offline
   * (Sync Engine cần nó lúc dựng hàng đợi). An toàn vì quyền thật do RLS kiểm tra bằng JWT trên server:
   * gửi user_id giả thì policy WITH CHECK (auth.uid() = user_id) chặn ngay.
   */
  async requireUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getSession()
    if (error || data.session?.user.id !== this.ownerId) throw new SessionChangedError()
    return this.ownerId
  }

  readonly profile = {
    get: async () => {
      const row: unknown = unwrap(
        await this.client
          .from('profiles')
          .select('display_name, theme_preference, streak_count, streak_freezes, study_presets_json')
          .maybeSingle(),
      )
      return row === null ? null : ProfileRowSchema.parse(row)
    },
  }

  readonly subjects = {
    list: async (): Promise<Subject[]> => {
      const rows: unknown = unwrap(
        await this.client.from('subjects').select(SUBJECT_COLUMNS).eq('is_archived', false),
      )
      return z.array(SubjectRowSchema).parse(rows).sort(compareByExamDate)
    },

    getById: async (id: string): Promise<Subject | null> => {
      const row: unknown = unwrap(
        await this.client.from('subjects').select(SUBJECT_COLUMNS).eq('id', id).maybeSingle(),
      )
      return row === null ? null : SubjectRowSchema.parse(row)
    },

    create: async (input: NewSubject): Promise<Subject> => {
      const data = NewSubjectSchema.parse(input)
      const userId = await this.requireUserId()
      const row: unknown = unwrap(
        await this.client
          .from('subjects')
          .insert(newSubjectToRow(data, userId))
          .select(SUBJECT_COLUMNS)
          .single(),
      )
      return SubjectRowSchema.parse(row)
    },

    update: async (id: string, patch: SubjectPatch): Promise<Subject> => {
      const changes = subjectPatchToRow(SubjectPatchSchema.parse(patch))
      const row: unknown = unwrap(
        await this.client
          .from('subjects')
          .update(changes)
          .eq('id', id)
          .select(SUBJECT_COLUMNS)
          .maybeSingle(),
      )
      if (row === null) throw new EntityNotFoundError('Subject', id)
      return SubjectRowSchema.parse(row)
    },
  }

  readonly notes: NoteRepository
  readonly cards: CardRepository
  readonly tasks: IRepository['tasks'] = {
    list: () => readPages(TaskSchema, (from, to, options) =>
      this.client.from('study_tasks').select('id,subjectId:subject_id,title,dueDate:due_date,done', options)
        .order('due_date').order('id').range(from, to)),
    save: async (input, isNew) => {
      const t = TaskSchema.parse(input)
      const fields = { subject_id: t.subjectId, title: t.title, due_date: t.dueDate, done: t.done }
      if (isNew) {
        unwrap(await this.client.from('study_tasks').upsert({ id: t.id, user_id: await this.requireUserId(), ...fields }, { onConflict: 'id', ignoreDuplicates: true }))
      } else {
        unwrap(await this.client.from('study_tasks').update(fields).eq('id', t.id))
      }
    },
    remove: async (id) => { unwrap(await this.client.from('study_tasks').delete().eq('id', id)) },
  }
  readonly timetable: IRepository['timetable'] = {
    list: () => readPages(TimetableSlotRowSchema, (from, to, options) =>
      this.client.from('timetable_slots').select(TIMETABLE_COLUMNS, options)
        .order('day_of_week').order('start_time').order('id').range(from, to)),
    save: async (input, isNew) => {
      const slot = TimetableSlotSchema.parse(input)
      const row = timetableSlotToRow(slot, await this.requireUserId())
      if (isNew) {
        unwrap(await this.client.from('timetable_slots').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
      } else {
        const { id: _id, owner_id: _owner, ...fields } = row
        unwrap(await this.client.from('timetable_slots').update(fields).eq('id', slot.id))
      }
    },
    saveMany: async (inputs) => {
      if (!inputs.length) return
      const ownerId = await this.requireUserId()
      const rows = inputs.map((input) => timetableSlotToRow(TimetableSlotSchema.parse(input), ownerId))
      unwrap(await this.client.from('timetable_slots').upsert(rows, { onConflict: 'id', ignoreDuplicates: true }))
    },
    remove: async (id) => { unwrap(await this.client.from('timetable_slots').delete().eq('id', id)) },
  }
  readonly exams: ExamRepository

  readonly mistakes: MistakeRepository

  readonly algoProblems: AlgoProblemRepository
  readonly search: SearchRepository

  readonly focusSessions = {
    create: async (input: NewFocusSession): Promise<FocusSession> => {
      const data = NewFocusSessionSchema.parse(input)
      const userId = await this.requireUserId()
      const row: unknown = unwrap(
        await this.client
          .from('focus_sessions')
          .upsert({ ...newFocusSessionToRow(data, userId), id: data.id ?? crypto.randomUUID() }, { onConflict: 'id', ignoreDuplicates: true })
          .select(FOCUS_SESSION_COLUMNS)
          .maybeSingle(),
      )
      if (row === null && data.id) {
        const existing = unwrap(await this.client.from('focus_sessions').select(FOCUS_SESSION_COLUMNS).eq('id', data.id).single())
        return FocusSessionRowSchema.parse(existing)
      }
      return FocusSessionRowSchema.parse(row)
    },

    listRecent: async (limit: number): Promise<FocusSession[]> => {
      const rows: unknown = unwrap(
        await this.client
          .from('focus_sessions')
          .select(FOCUS_SESSION_COLUMNS)
          .order('started_at', { ascending: false })
          .limit(limit),
      )
      return z.array(FocusSessionRowSchema).parse(rows)
    },

    listSince: async (sinceIso: string): Promise<FocusSession[]> => {
      return readPages(FocusSessionRowSchema, (from, to, options) =>
        this.client.from('focus_sessions').select(FOCUS_SESSION_COLUMNS, options)
          .gte('started_at', sinceIso).order('started_at').order('id').range(from, to),
      )
    },
  }
}
