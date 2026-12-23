import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import rawSeed from '@contracts/demo_seed_data.json'
import rawDeck from '@contracts/sample_deck_networks.json'
import { backupBlob, backupCounts, backupFileName, createBackup, MAX_BACKUP_BYTES, parseBackup } from '@/lib/backup/backupFormat'
import { StudyOSGuestDb } from '@/lib/dexieDb'
import { buildDemoSeed } from '@/repositories/guest/demoSeed'
import { LocalGuestRepository } from '@/repositories/LocalGuestRepository'
import { parseDemoSeed } from '@/types/seed'

const NOW = new Date('2026-12-03T09:00:00+07:00')
let db: StudyOSGuestDb
let counter = 0

function makeRepo() {
  const loadSeed = vi.fn(async () => parseDemoSeed(rawSeed))
  return { repo: new LocalGuestRepository({ db, loadSeed }), loadSeed }
}

beforeEach(() => {
  db = new StudyOSGuestDb(`test-backup-${++counter}`)
})
afterEach(async () => {
  await db.delete()
})

describe('parseBackup', () => {
  const valid = () => createBackup({ profile: null, subjects: [], notes: [], mistakes: [], algoProblems: [], focusSessions: [], cards: [], examBanks: [], examAttempts: [] }, NOW, '0.4.0')

  it('đọc lại được file vừa tạo', () => {
    const result = parseBackup(JSON.stringify(valid()))
    expect(result.ok).toBe(true)
  })

  it('kiểm tra đúng số byte UTF-8 cả ở ngưỡng 25 MiB và khi vượt một byte', () => {
    const data = valid().data
    const remaining = MAX_BACKUP_BYTES - backupBlob(data, NOW, '').size
    const version = 'ộ'.repeat(Math.floor(remaining / 3)) + 'a'.repeat(remaining % 3)
    expect(backupBlob(data, NOW, version).size).toBe(MAX_BACKUP_BYTES)
    expect(() => backupBlob(data, NOW, version + 'a')).toThrow(/25 MiB/)
  })

  it('báo lỗi rõ ràng: không phải JSON / không phải StudyOS / phiên bản mới hơn', () => {
    expect(parseBackup('{oops')).toEqual({ ok: false, error: 'File không phải JSON hợp lệ.' })
    expect(parseBackup('{"format":"other"}')).toEqual({ ok: false, error: 'Đây không phải file sao lưu StudyOS.' })
    const newer = parseBackup(JSON.stringify({ ...valid(), version: 9 }))
    expect(newer.ok === false && newer.error).toMatch(/phiên bản StudyOS mới hơn/)
  })

  it('chỉ ra đúng chỗ dữ liệu sai', () => {
    const broken = valid() as unknown as { data: { subjects: unknown[] } }
    broken.data.subjects.push({ id: 's1', name: 'X', colorHex: 'blue' })
    const result = parseBackup(JSON.stringify(broken))
    expect(result.ok === false && result.error).toMatch(/data\.subjects\.0\./)
  })

  it('từ chối lượt thi trỏ tới bộ đề không có trong file', () => {
    const attempt = {
      id: 'a1',
      bankId: 'bank_mat',
      subjectId: null,
      mode: 'normal' as const,
      scorePct: 50,
      correctCount: 1,
      totalQuestions: 2,
      durationSeconds: 60,
      tabSwitchWarnings: 0,
      snapshot: { bankTitle: 'X', questions: [], results: [] },
      completedAt: NOW.toISOString(),
    }
    const result = parseBackup(JSON.stringify({ ...valid(), data: { ...valid().data, examAttempts: [attempt] } }))
    expect(result.ok === false && result.error).toMatch(/trỏ tới bộ đề không có/)
  })

  it('tên file theo ngày địa phương', () => {
    expect(backupFileName(new Date(2026, 11, 3, 23, 59))).toBe('studyos-backup-2026-12-03.json')
  })
})

describe('LocalGuestRepository sao lưu / khôi phục', () => {
  it('xuất -> sửa -> khôi phục trả về đúng trạng thái lúc xuất', async () => {
    const { repo } = makeRepo()
    const snapshot = await repo.exportData()
    expect(backupCounts(snapshot).find((c) => c.label === 'Ghi chú')?.count).toBe(snapshot.notes.length)

    await repo.notes.update('note_dijkstra', { contentMd: 'đã sửa' })
    await repo.subjects.create({ code: null, name: 'Môn mới', colorHex: '#123456', examDate: null, targetChapters: 2 })

    const parsed = parseBackup(JSON.stringify(createBackup(snapshot, NOW, 'test')))
    if (!parsed.ok) throw new Error(parsed.error)
    await repo.restoreData(parsed.backup.data)

    expect(await repo.exportData()).toEqual(snapshot)
  })

  it('mở lại app sau khi khôi phục không bị dữ liệu demo nạp đè', async () => {
    const { repo } = makeRepo()
    const data = await repo.exportData()
    await repo.restoreData({ ...data, subjects: data.subjects.slice(0, 1), notes: [] })

    const { repo: reopened } = makeRepo()
    expect(await reopened.subjects.list()).toHaveLength(1)
    expect(await reopened.notes.list()).toEqual([])
  })

  it('khôi phục vào máy chưa từng mở demo cũng không bị seed chèn thêm', async () => {
    const { repo: source } = makeRepo()
    const data = await source.exportData()
    await db.delete()
    db = new StudyOSGuestDb(`test-backup-${++counter}`)

    const { repo, loadSeed } = makeRepo()
    await repo.restoreData({ ...data, mistakes: [] })
    expect(await repo.mistakes.list()).toEqual([])
    expect(loadSeed).toHaveBeenCalledTimes(1) // chỉ để đọc version, không seed
  })
})

describe('sổ mẫu đầy đủ như trong app', () => {
  it('sao lưu được, tệp đọc lại được và giữ đủ đầu việc', async () => {
    const repo = new LocalGuestRepository({ db, loadSeed: async () => buildDemoSeed(rawSeed, rawDeck, NOW) })
    const data = await repo.exportData()
    const result = parseBackup(await backupBlob(data, NOW, 'test').text())
    if (!result.ok) throw new Error(result.error)
    expect(result.backup.data.tasks).toHaveLength(4)
  })
})
