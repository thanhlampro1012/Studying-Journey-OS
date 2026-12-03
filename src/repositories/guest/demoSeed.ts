/**
 * Dựng dữ liệu demo đầy đủ: seed chính + đề thi mẫu sinh từ Portable Deck
 * (contracts/sample_deck_networks.json) -> chứng minh luôn luồng nhập deck chạy được.
 */
import { parseDeckText } from '@/features/exam/lib/portableDeck'
import { ExamBankSchema } from '@/types/exam'
import { parseDemoSeed, type DemoSeed } from '@/types/seed'
import { demoExamAttempts, demoFocusSessions } from './demoHistory'

export const DEMO_BANK_ID = 'bank_demo_net'
const DEMO_NET_SUBJECT = 'sub_net'

export function buildDemoSeed(rawSeed: unknown, rawDeck: unknown, now: Date = new Date()): DemoSeed {
  const seed = parseDemoSeed(rawSeed)
  const parsed = parseDeckText(JSON.stringify(rawDeck), seed.subjects)
  if (!parsed.ok) throw new Error(`Deck demo không hợp lệ: ${parsed.errors.join('; ')}`)
  const bank = ExamBankSchema.parse({
    ...parsed.bank,
    // Mã môn trong deck mẫu khác mã môn demo -> gắn thẳng vào môn Mạng máy tính
    subjectId: parsed.bank.subjectId ?? (seed.subjects.some((s) => s.id === DEMO_NET_SUBJECT) ? DEMO_NET_SUBJECT : null),
    id: DEMO_BANK_ID,
    createdAt: '2026-11-28T08:00:00.000Z',
  })
  const activeSubjects = seed.subjects.filter((s) => !s.isArchived)
  return { ...seed, examBanks: [bank], focusSessions: demoFocusSessions(activeSubjects, now), examAttempts: demoExamAttempts(bank, now) }
}
