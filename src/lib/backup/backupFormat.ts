/**
 * Định dạng file sao lưu dữ liệu Guest Mode (`studyos-backup-YYYY-MM-DD.json`).
 *
 * Vì sao cần: ở Guest Mode mọi dữ liệu chỉ nằm trong IndexedDB của MỘT trình duyệt — xóa dữ liệu duyệt web
 * hay đổi máy là mất. File JSON này mang dữ liệu đi được, và là cầu nối sang Cloud Mode sau này.
 *
 * Vì sao validate kỹ bằng Zod: file đến từ bên ngoài (có thể bị sửa tay, hỏng, hoặc của app khác).
 * Ghi dữ liệu sai hình dạng vào IndexedDB sẽ làm hỏng app ở chỗ khác, khó lần ra — nên chặn ngay cửa vào.
 * Tài liệu PDF không nằm trong bản sao lưu (nặng, và người dùng vẫn còn file gốc).
 */
import { z } from 'zod'
import { ReviewCardSchema } from '@/types/cards'
import { TaskSchema, TimetableSlotSchema, AlgoProblemSchema, FocusSessionSchema, MistakeSchema, NoteSchema, ProfileSchema, SubjectSchema } from '@/types/domain'
import { ExamAttemptSchema, ExamBankSchema } from '@/types/exam'

export const BACKUP_FORMAT = 'studyos-backup'
export const BACKUP_VERSION = 1
/** Giới hạn theo số byte UTF-8 của file, áp dụng cả khi tạo và khi đọc. */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024
export const BACKUP_SIZE_ERROR = 'Bản sao vượt giới hạn 25 MiB. Hãy dùng bản JSON gọn hơn. Dữ liệu trong sổ vẫn được giữ nguyên.'

export const BackupDataSchema = z.object({
  profile: ProfileSchema.nullable(),
  tasks: z.array(TaskSchema).optional(),
  timetableSlots: z.array(TimetableSlotSchema).optional(),
  subjects: z.array(SubjectSchema),
  notes: z.array(NoteSchema),
  mistakes: z.array(MistakeSchema),
  algoProblems: z.array(AlgoProblemSchema),
  focusSessions: z.array(FocusSessionSchema),
  cards: z.array(ReviewCardSchema),
  examBanks: z.array(ExamBankSchema),
  examAttempts: z.array(ExamAttemptSchema),
})
export type BackupData = z.infer<typeof BackupDataSchema>

export const BackupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.iso.datetime({ offset: true }),
  appVersion: z.string(),
  data: BackupDataSchema,
})
export type StudyOSBackup = z.infer<typeof BackupSchema>

export const BACKUP_SECTIONS: ReadonlyArray<{ key: Exclude<keyof BackupData, 'profile'>; label: string }> = [
  { key: 'tasks', label: 'Đầu việc' },
  { key: 'timetableSlots', label: 'Thời khóa biểu' },
  { key: 'subjects', label: 'Môn học' },
  { key: 'notes', label: 'Ghi chú' },
  { key: 'cards', label: 'Thẻ ôn' },
  { key: 'mistakes', label: 'Lỗi sai' },
  { key: 'examBanks', label: 'Bộ đề' },
  { key: 'examAttempts', label: 'Lượt thi' },
  { key: 'algoProblems', label: 'Bài thuật toán' },
  { key: 'focusSessions', label: 'Phiên tập trung' },
]

export function backupCounts(data: BackupData): Array<{ label: string; count: number }> {
  return BACKUP_SECTIONS.map(({ key, label }) => ({ label, count: data[key]?.length ?? 0 }))
}

export function createBackup(data: BackupData, now: Date, appVersion: string): StudyOSBackup {
  return BackupSchema.parse({ format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), appVersion, data })
}

export function backupBlob(data: BackupData, now: Date, appVersion: string): Blob {
  const backup = createBackup(data, now, appVersion)
  const dangling = danglingReference(backup.data)
  if (dangling) throw new Error(dangling)
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  if (blob.size > MAX_BACKUP_BYTES) throw new Error(BACKUP_SIZE_ERROR)
  return blob
}

export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `studyos-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

export type ParseBackupResult = { ok: true; backup: StudyOSBackup } | { ok: false; error: string }

/** Đọc + kiểm tra file sao lưu. Trả lỗi tiếng Việt chỉ rõ chỗ sai thay vì ném exception. */
export function parseBackup(text: string): ParseBackupResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'File không phải JSON hợp lệ.' }
  }
  if (typeof raw !== 'object' || raw === null || (raw as { format?: unknown }).format !== BACKUP_FORMAT) {
    return { ok: false, error: 'Đây không phải file sao lưu StudyOS.' }
  }
  const version = (raw as { version?: unknown }).version
  if (typeof version === 'number' && version > BACKUP_VERSION) {
    return { ok: false, error: `File được tạo bởi phiên bản StudyOS mới hơn (định dạng v${version}). Hãy cập nhật app rồi thử lại.` }
  }
  const parsed = BackupSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const where = issue?.path.length ? issue.path.join('.') : 'gốc'
    const reason = issue?.code === 'invalid_type' ? `thiếu hoặc sai kiểu dữ liệu (cần ${issue.expected})` : 'giá trị không hợp lệ'
    return { ok: false, error: `File sao lưu bị lỗi ở "${where}": ${reason}.` }
  }
  const dangling = danglingReference(parsed.data.data)
  if (dangling) return { ok: false, error: dangling }
  return { ok: true, backup: parsed.data }
}

/** Kiểm tra tham chiếu: lượt thi phải trỏ tới bộ đề có trong file (màn kết quả cần đọc bộ đề). */
function danglingReference(data: BackupData): string | null {
  const banks = new Set(data.examBanks.map((b) => b.id))
  const orphan = data.examAttempts.find((a) => a.bankId !== null && !banks.has(a.bankId))
  return orphan ? `Lượt thi "${orphan.id}" trỏ tới bộ đề không có trong file.` : null
}
