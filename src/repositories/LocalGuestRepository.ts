/**
 * LocalGuestRepository — chạy 100% trên IndexedDB, không cần đăng nhập hay mạng.
 *
 * Seed "lười" (lazy) và idempotent: lần đầu truy cập sẽ nạp `demo_seed_data.json` trong
 * một transaction duy nhất; các lần sau chỉ đọc mốc `seedVersion` trong bảng meta.
 * Khi file seed đổi version, dữ liệu demo được nạp lại -> recruiter luôn thấy bản mới nhất.
 */
import type { StudyOSGuestDb } from '@/lib/dexieDb'
import type { DemoSeed } from '@/types/seed'
import {
  TaskSchema,
  TimetableSlotSchema,
  FocusSessionSchema,
  NewFocusSessionSchema,
  NewSubjectSchema,
  SubjectPatchSchema,
  SubjectSchema,
  type FocusSession,
  type NewFocusSession,
  type NewSubject,
  type Subject,
  type SubjectPatch,
  type TimetableSlot,
} from '@/types/domain'
import { EntityNotFoundError, compareByExamDate, type AlgoProblemRepository, type CardRepository, type ExamRepository, type IRepository, type MistakeRepository, type NoteRepository, type SearchRepository } from './IRepository'
import { createLocalSearch } from './localSearch'
import type { BackupData } from '@/lib/backup/backupFormat'
import { createGuestAlgo } from './guest/guestAlgo'
import { exportGuestData, restoreGuestData } from './guest/guestBackup'
import { createGuestCards } from './guest/guestCards'
import { createGuestExams } from './guest/guestExams'
import { createGuestMistakes } from './guest/guestMistakes'
import { createGuestNotes } from './guest/guestNotes'

const SEED_VERSION_KEY = 'seedVersion'

const compareTimetable = (a: TimetableSlot, b: TimetableSlot) =>
  a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title, 'vi')

function demoTimetableSlots(subjects: readonly Subject[]): TimetableSlot[] {
  const byCode = (code: string) => subjects.find((s) => s.code === code)
  const dsa = byCode('CS201')
  const net = byCode('CS204')
  const math = byCode('MTH202')
  const eng = byCode('ENG210')
  const out: TimetableSlot[] = []
  if (dsa) {
    out.push({ id: 'demo_tt_1', subjectId: dsa.id, title: dsa.name, dayOfWeek: 1, startTime: '07:30', endTime: '09:30', room: 'B4-201', note: 'Lý thuyết & phân tích độ phức tạp' })
    out.push({ id: 'demo_tt_2', subjectId: dsa.id, title: `${dsa.name} (Thực hành)`, dayOfWeek: 4, startTime: '13:30', endTime: '15:30', room: 'Lab C1', note: 'Code cài đặt cây & đồ thị' })
  }
  if (net) {
    out.push({ id: 'demo_tt_3', subjectId: net.id, title: net.name, dayOfWeek: 2, startTime: '09:45', endTime: '11:45', room: 'A2-305', note: 'TCP/IP & Wireshark' })
  }
  if (math) {
    out.push({ id: 'demo_tt_4', subjectId: math.id, title: math.name, dayOfWeek: 3, startTime: '07:30', endTime: '09:30', room: 'B1-102', note: 'Bài tập phân phối xác suất' })
  }
  if (eng) {
    out.push({ id: 'demo_tt_5', subjectId: eng.id, title: eng.name, dayOfWeek: 5, startTime: '15:45', endTime: '17:30', room: 'D3-401', note: 'Reading & Speaking' })
  }
  return out
}

/**
 * "Seed bổ sung": phần dữ liệu demo thêm vào SAU khi seed đã phát hành. Máy đã có dữ liệu demo
 * (có thể người dùng đang học thật trên Guest Mode) chỉ được THÊM phần mới, không bị xóa nạp lại
 * như khi đổi version. Mỗi phần chạy đúng một lần, đánh dấu bằng khóa trong bảng meta.
 */
const SEED_ADDITIONS: ReadonlyArray<{ key: string; apply: (db: StudyOSGuestDb, seed: DemoSeed) => Promise<unknown> }> = [
  { key: 'seedAddition:cards-v1', apply: (db, seed) => db.cards.bulkPut(seed.cards) },
  { key: 'seedAddition:examBanks-v1', apply: (db, seed) => db.examBanks.bulkPut(seed.examBanks) },
  // Lịch sử học mẫu (id cố định demo_*): chỉ thêm, không đụng phiên/lượt thi thật của người dùng
  {
    key: 'seedAddition:history-v1',
    apply: async (db, seed) => {
      await db.focusSessions.bulkPut(seed.focusSessions)
      await db.examAttempts.bulkPut(seed.examAttempts)
    },
  },
  // Chỉ thêm bài demo còn thiếu — bài người dùng đã sửa (algo_01, algo_02) giữ nguyên
  {
    key: 'seedAddition:algo-v1',
    apply: async (db, seed) => {
      const existing = new Set(await db.algoProblems.toCollection().primaryKeys())
      return db.algoProblems.bulkAdd(seed.algoProblems.filter((p) => !existing.has(p.id)))
    },
  },
  // Ghi chú mẫu có [[liên kết]] chéo cho Knowledge Graph — chỉ thêm id còn thiếu
  {
    key: 'seedAddition:notes-v1',
    apply: async (db, seed) => {
      const existing = new Set(await db.notes.toCollection().primaryKeys())
      return db.notes.bulkAdd(seed.notes.filter((n) => !existing.has(n.id)))
    },
  },
  // Thời khóa biểu mẫu gắn sẵn với các môn Demo — chỉ thêm khi bảng đang trống
  {
    key: 'seedAddition:timetable-v1',
    apply: async (db, seed) => {
      if ((await db.timetableSlots.count()) > 0) return
      return db.timetableSlots.bulkPut(demoTimetableSlots(seed.subjects))
    },
  },
]

export interface LocalGuestRepositoryOptions {
  db: StudyOSGuestDb
  mode?: 'guest' | 'personal'
  /** Hàm trả về seed đã validate — tách ra để test có thể bơm seed giả. */
  loadSeed: () => Promise<DemoSeed>
  /** Sinh id cho bản ghi mới — inject được để test cho ra kết quả xác định. */
  generateId?: () => string
  /** Đồng hồ — inject được để test updatedAt. */
  now?: () => Date
}

export class LocalGuestRepository implements IRepository {
  readonly mode: 'guest' | 'personal'
  private readonly db: StudyOSGuestDb
  private readonly loadSeed: () => Promise<DemoSeed>
  private readonly generateId: () => string
  private readonly now: () => Date
  private seeding: Promise<void> | null = null

  constructor(options: LocalGuestRepositoryOptions) {
    this.mode = options.mode ?? 'guest'
    this.db = options.db
    this.loadSeed = options.loadSeed
    this.generateId = options.generateId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
    // Gán trong constructor (không phải field initializer) vì cần this.db đã có giá trị
    const deps = {
      db: this.db,
      ready: () => this.ensureSeeded(),
      generateId: () => this.generateId(),
      now: () => this.now(),
    }
    this.notes = createGuestNotes(deps)
    this.cards = createGuestCards(deps)
    this.mistakes = createGuestMistakes(deps)
    this.exams = createGuestExams(deps)
    this.algoProblems = createGuestAlgo(deps)
  }

  /** Đảm bảo dữ liệu demo đã nạp. Gọi nhiều lần đồng thời vẫn chỉ seed một lần. */
  ensureSeeded(): Promise<void> {
    if (this.mode === 'personal') return Promise.resolve()
    this.seeding ??= this.seedIfNeeded().catch((error: unknown) => {
      this.seeding = null // cho phép thử lại ở lần gọi sau
      throw error
    })
    return this.seeding
  }

  /** Toàn bộ dữ liệu hiện có, để tải về thành file sao lưu. */
  async exportData(): Promise<BackupData> {
    await this.ensureSeeded()
    return exportGuestData(this.db)
  }

  /** Thay toàn bộ dữ liệu bằng bản sao lưu, đánh dấu đã seed để demo không nạp đè lên. */
  async restoreData(data: BackupData): Promise<void> {
    if (this.mode === 'personal') return restoreGuestData(this.db, data, [])
    const seed = await this.loadSeed()
    const markers = [{ key: SEED_VERSION_KEY, value: seed.version }, ...SEED_ADDITIONS.map((a) => ({ key: a.key, value: seed.version }))]
    await restoreGuestData(this.db, data, markers)
    this.seeding = Promise.resolve()
  }

  /** Xóa mọi thay đổi của khách và nạp lại dữ liệu demo gốc. */
  async reset(): Promise<void> {
    if (this.mode !== 'guest') throw new Error('Chỉ có thể đặt lại dữ liệu Demo')
    await this.ensureSeeded()
    await this.seedIfNeeded(true)
  }

  private async seedIfNeeded(force = false): Promise<void> {
    const seed = await this.loadSeed()
    const { db } = this
    await db.transaction(
      'rw',
      [db.meta, db.profile, db.subjects, db.notes, db.mistakes, db.algoProblems, db.focusSessions, db.cards, db.examBanks, db.examAttempts, db.tasks, db.timetableSlots],
      async () => {
        const current = await db.meta.get(SEED_VERSION_KEY)
        if (!force && current?.value === seed.version) {
          for (const addition of SEED_ADDITIONS) {
            if (await db.meta.get(addition.key)) continue
            await addition.apply(db, seed)
            await db.meta.put({ key: addition.key, value: seed.version })
          }
          return
        }
        await Promise.all([
          db.profile.clear(),
          db.subjects.clear(),
          db.notes.clear(),
          db.mistakes.clear(),
          db.algoProblems.clear(),
          db.focusSessions.clear(),
          db.cards.clear(),
          db.examBanks.clear(),
          db.examAttempts.clear(),
          db.tasks.clear(),
          db.timetableSlots.clear(),
        ])
        await db.profile.put({ key: 'me', ...seed.profile })
        await db.subjects.bulkPut(seed.subjects)
        await db.notes.bulkPut(seed.notes)
        await db.mistakes.bulkPut(seed.mistakes)
        await db.algoProblems.bulkPut(seed.algoProblems)
        await db.cards.bulkPut(seed.cards)
        await db.examBanks.bulkPut(seed.examBanks)
        await db.focusSessions.bulkPut(seed.focusSessions)
        await db.examAttempts.bulkPut(seed.examAttempts)
        await db.timetableSlots.bulkPut(demoTimetableSlots(seed.subjects))
        await db.meta.put({ key: SEED_VERSION_KEY, value: seed.version })
        // Seed mới tinh đã gồm mọi phần bổ sung
        await db.meta.bulkPut(SEED_ADDITIONS.map((a) => ({ key: a.key, value: seed.version })))
      },
    )
  }

  readonly profile = {
    get: async () => {
      await this.ensureSeeded()
      const record = await this.db.profile.get('me')
      if (!record) return null
      const { key: _key, ...profile } = record
      return profile
    },
  }

  readonly subjects = {
    list: async (): Promise<Subject[]> => {
      await this.ensureSeeded()
      const all = await this.db.subjects.toArray()
      return all.filter((s) => !s.isArchived).sort(compareByExamDate)
    },

    getById: async (id: string): Promise<Subject | null> => {
      await this.ensureSeeded()
      return (await this.db.subjects.get(id)) ?? null
    },

    create: async (input: NewSubject): Promise<Subject> => {
      await this.ensureSeeded()
      const data = NewSubjectSchema.parse(input)
      const subject = SubjectSchema.parse({ ...data, id: this.generateId(), xp: 0, isArchived: false })
      await this.db.subjects.add(subject)
      return subject
    },

    update: async (id: string, patch: SubjectPatch): Promise<Subject> => {
      await this.ensureSeeded()
      const changes = SubjectPatchSchema.parse(patch)
      return this.db.transaction('rw', this.db.subjects, async () => {
        const existing = await this.db.subjects.get(id)
        if (!existing) throw new EntityNotFoundError('Subject', id)
        const updated = SubjectSchema.parse({ ...existing, ...changes, id })
        await this.db.subjects.put(updated)
        return updated
      })
    },
  }

  readonly notes: NoteRepository
  readonly cards: CardRepository
  readonly tasks: IRepository['tasks'] = {
    list: async () => { await this.ensureSeeded(); return this.db.tasks.orderBy('dueDate').toArray() },
    save: async (task) => { await this.ensureSeeded(); await this.db.tasks.put(TaskSchema.parse(task)) },
    remove: async (id) => { await this.ensureSeeded(); await this.db.tasks.delete(id) },
  }
  readonly timetable: IRepository['timetable'] = {
    list: async () => {
      await this.ensureSeeded()
      return (await this.db.timetableSlots.toArray()).sort(compareTimetable)
    },
    save: async (slot) => {
      await this.ensureSeeded()
      await this.db.timetableSlots.put(TimetableSlotSchema.parse(slot))
    },
    saveMany: async (slots) => {
      await this.ensureSeeded()
      const parsed = slots.map((s) => TimetableSlotSchema.parse(s))
      if (parsed.length) await this.db.timetableSlots.bulkPut(parsed)
    },
    remove: async (id) => {
      await this.ensureSeeded()
      await this.db.timetableSlots.delete(id)
    },
  }
  readonly exams: ExamRepository

  readonly mistakes: MistakeRepository

  readonly algoProblems: AlgoProblemRepository

  readonly search: SearchRepository = createLocalSearch(this)

  readonly focusSessions = {
    create: async (input: NewFocusSession): Promise<FocusSession> => {
      const data = NewFocusSessionSchema.parse(input)
      const session = FocusSessionSchema.parse({ ...data, id: data.id ?? this.generateId() })
      // Hai tab có thể xác nhận cùng lúc trên trình duyệt thiếu Web Locks.
      return this.db.transaction('rw', this.db.focusSessions, async () => {
        const existing = await this.db.focusSessions.get(session.id)
        if (existing) return existing
        await this.db.focusSessions.add(session)
        return session
      })
    },

    listRecent: async (limit: number): Promise<FocusSession[]> => {
      await this.ensureSeeded()
      return this.db.focusSessions.orderBy('startedAt').reverse().limit(limit).toArray()
    },

    listSince: async (sinceIso: string): Promise<FocusSession[]> => {
      await this.ensureSeeded()
      return this.db.focusSessions.where('startedAt').aboveOrEqual(sinceIso).sortBy('startedAt')
    },
  }
}
