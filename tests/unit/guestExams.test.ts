import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import rawSeed from '@contracts/demo_seed_data.json'
import rawDeck from '@contracts/sample_deck_networks.json'
import { gradeAttempt } from '@/features/exam/lib/examGrader'
import { StudyOSGuestDb } from '@/lib/dexieDb'
import { LocalGuestRepository } from '@/repositories/LocalGuestRepository'
import { DEMO_BANK_ID, buildDemoSeed } from '@/repositories/guest/demoSeed'
import type { DemoSeed } from '@/types/seed'

const dbs: Dexie[] = []
let counter = 0
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

function setup(loadSeed: () => Promise<DemoSeed> = async () => buildDemoSeed(rawSeed, rawDeck), name = `exams-test-${++counter}`) {
  const db = new StudyOSGuestDb(name)
  dbs.push(db)
  let t = Date.UTC(2027, 0, 1, 8)
  let n = 0
  const repo = new LocalGuestRepository({ db, loadSeed, generateId: () => `id_${++n}`, now: () => new Date((t += 60_000)) })
  return { db, repo }
}

describe('buildDemoSeed', () => {
  it('đề demo sinh từ deck mẫu, gắn môn Mạng máy tính, đủ loại câu', () => {
    const seed = buildDemoSeed(rawSeed, rawDeck)
    const bank = seed.examBanks[0]
    expect(bank).toMatchObject({ id: DEMO_BANK_ID, subjectId: 'sub_net', sourceType: 'imported_deck' })
    expect(new Set(bank?.questions.map((q) => q.questionType))).toEqual(new Set(['single_choice', 'multi_choice', 'short_answer', 'essay']))
  })
})

describe('Guest exams', () => {
  it('Demo có sẵn đề thi thử', async () => {
    const { repo } = setup()
    expect((await repo.exams.listBanks()).map((b) => b.id)).toEqual([DEMO_BANK_ID])
  })

  it('tạo đề mới lên đầu; xóa đề KHÔNG xóa lượt thi (snapshot bất biến)', async () => {
    const { repo } = setup()
    const demo = await repo.exams.getBank(DEMO_BANK_ID)
    if (!demo) throw new Error('missing demo bank')
    const bank = await repo.exams.createBank({ ...demo, title: 'Đề của tôi', sourceType: 'manual' })
    expect((await repo.exams.listBanks())[0]?.id).toBe(bank.id)

    const graded = gradeAttempt({ questions: bank.questions, answers: {}, flags: {}, seconds: {}, selfMarks: {} })
    const attempt = await repo.exams.saveAttempt({
      bankId: bank.id,
      subjectId: bank.subjectId,
      mode: 'boss_fight',
      scorePct: graded.scorePct,
      correctCount: graded.correctCount,
      totalQuestions: bank.questions.length,
      durationSeconds: 30,
      tabSwitchWarnings: 2,
      snapshot: { bankTitle: bank.title, questions: bank.questions, results: graded.results },
      completedAt: '2027-01-01T09:00:00.000Z',
    })
    await repo.exams.removeBank(bank.id)
    expect(await repo.exams.getBank(bank.id)).toBeNull()
    const kept = await repo.exams.getAttempt(attempt.id)
    expect(kept?.snapshot.bankTitle).toBe('Đề của tôi')
    expect(kept?.snapshot.questions).toHaveLength(bank.questions.length)
  })

  it('listAttempts: mới nhất trước, lọc theo đề, giới hạn', async () => {
    const { repo } = setup()
    const bank = await repo.exams.getBank(DEMO_BANK_ID)
    if (!bank) throw new Error('missing')
    const base = { bankId: bank.id, subjectId: 'sub_net', mode: 'normal' as const, scorePct: 50, correctCount: 4, totalQuestions: 8, durationSeconds: 60, tabSwitchWarnings: 0, snapshot: { bankTitle: bank.title, questions: bank.questions, results: [] } }
    await repo.exams.saveAttempt({ ...base, completedAt: '2027-01-01T09:00:00.000Z' })
    await repo.exams.saveAttempt({ ...base, completedAt: '2027-01-03T09:00:00.000Z' })
    await repo.exams.saveAttempt({ ...base, bankId: 'other', completedAt: '2027-01-02T09:00:00.000Z' })
    // Bỏ qua 2 lượt thi mẫu của Demo (id demo_*), chỉ xét lượt do test tạo
    const mine = (await repo.exams.listAttempts({ bankId: bank.id })).filter((a) => !a.id.startsWith('demo_'))
    expect(mine.map((a) => a.completedAt)).toEqual(['2027-01-03T09:00:00.000Z', '2027-01-01T09:00:00.000Z'])
    expect(await repo.exams.listAttempts({ limit: 1 })).toHaveLength(1)
  })

  it('từ chối đề không hợp lệ (không có câu nào)', async () => {
    const { repo } = setup()
    await expect(repo.exams.createBank({ subjectId: null, title: 'Rỗng', description: null, timeLimitMinutes: 10, sourceType: 'manual', questions: [] })).rejects.toThrow()
  })
})

describe('Seed bổ sung (máy đã dùng Demo từ bản cũ)', () => {
  it('chỉ THÊM thẻ + đề mẫu, không xóa dữ liệu người dùng đã nhập', async () => {
    const full = buildDemoSeed(rawSeed, rawDeck)
    const name = `exams-additive-${++counter}`
    // Bản cũ: seed chưa có thẻ/đề
    const old = setup(async () => ({ ...full, cards: [], examBanks: [] }), name)
    const mine = await old.repo.notes.create({ subjectId: 'sub_net', title: 'Ghi chú thật của tôi', contentMd: 'quan trọng' })
    await old.db.meta.bulkDelete(['seedAddition:cards-v1', 'seedAddition:examBanks-v1']) // giả lập máy cài bản cũ
    old.db.close()

    // Bản mới mở cùng IndexedDB
    const db = new StudyOSGuestDb(name)
    dbs.push(db)
    const repo = new LocalGuestRepository({ db, loadSeed: async () => full })
    expect(await repo.notes.getById(mine.id)).not.toBeNull()
    expect((await repo.cards.list()).length).toBe(full.cards.length)
    expect((await repo.exams.listBanks()).map((b) => b.id)).toEqual([DEMO_BANK_ID])
  })
})
