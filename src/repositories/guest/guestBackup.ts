/**
 * Sao lưu / khôi phục toàn bộ dữ liệu Guest Mode.
 * Khôi phục chạy trong MỘT transaction Dexie: xóa + ghi lại mọi bảng, nếu có lỗi giữa chừng
 * thì IndexedDB tự hoàn tác — không bao giờ rơi vào trạng thái "nửa cũ nửa mới".
 */
import type { MetaEntry, StudyOSGuestDb } from '@/lib/dexieDb'
import { BackupDataSchema, type BackupData } from '@/lib/backup/backupFormat'

export async function exportGuestData(db: StudyOSGuestDb): Promise<BackupData> {
  return db.transaction(
    'r',
    [db.profile, db.subjects, db.notes, db.mistakes, db.algoProblems, db.focusSessions, db.cards, db.examBanks, db.examAttempts, db.tasks, db.timetableSlots],
    async () => {
      const record = await db.profile.get('me')
      const profile = record ? (({ key: _key, ...rest }) => rest)(record) : null
      return BackupDataSchema.parse({
        profile,
        tasks: await db.tasks.toArray(),
        timetableSlots: await db.timetableSlots.toArray(),
        subjects: await db.subjects.toArray(),
        notes: await db.notes.toArray(),
        mistakes: await db.mistakes.toArray(),
        algoProblems: await db.algoProblems.toArray(),
        focusSessions: await db.focusSessions.orderBy('startedAt').toArray(),
        cards: await db.cards.toArray(),
        examBanks: await db.examBanks.toArray(),
        examAttempts: await db.examAttempts.toArray(),
      })
    },
  )
}

/**
 * Thay toàn bộ dữ liệu bằng bản sao lưu. `seedMarkers` = các khóa meta đánh dấu "đã seed"
 * (version + seed bổ sung) để lần mở app sau KHÔNG nạp đè dữ liệu demo lên dữ liệu vừa khôi phục.
 */
export async function restoreGuestData(db: StudyOSGuestDb, input: BackupData, seedMarkers: MetaEntry[]): Promise<void> {
  const data = BackupDataSchema.parse(input) // validate lần nữa ở cửa ghi — không tin dữ liệu từ ngoài
  await db.transaction(
    'rw',
    [db.meta, db.profile, db.subjects, db.notes, db.mistakes, db.algoProblems, db.focusSessions, db.cards, db.examBanks, db.examAttempts, db.tasks, db.timetableSlots],
    async () => {
      await Promise.all([
        db.profile.clear(),
        db.tasks.clear(),
        db.timetableSlots.clear(),
        db.subjects.clear(),
        db.notes.clear(),
        db.mistakes.clear(),
        db.algoProblems.clear(),
        db.focusSessions.clear(),
        db.cards.clear(),
        db.examBanks.clear(),
        db.examAttempts.clear(),
      ])
      await db.tasks.bulkPut(data.tasks ?? [])
      await db.timetableSlots.bulkPut(data.timetableSlots ?? [])
      if (data.profile) await db.profile.put({ key: 'me', ...data.profile })
      await db.subjects.bulkPut(data.subjects)
      await db.notes.bulkPut(data.notes)
      await db.mistakes.bulkPut(data.mistakes)
      await db.algoProblems.bulkPut(data.algoProblems)
      await db.focusSessions.bulkPut(data.focusSessions)
      await db.cards.bulkPut(data.cards)
      await db.examBanks.bulkPut(data.examBanks)
      await db.examAttempts.bulkPut(data.examAttempts)
      await db.meta.bulkPut(seedMarkers)
    },
  )
}
