/**
 * Dựng dữ liệu demo đầy đủ: seed chính + đề thi mẫu sinh từ Portable Deck
 * (contracts/sample_deck_networks.json) -> chứng minh luôn luồng nhập deck chạy được.
 */
import { parseDeckText } from '@/features/exam/lib/portableDeck'
import { ExamBankSchema } from '@/types/exam'
import { parseDemoSeed, type DemoSeed } from '@/types/seed'
import type { StudyTask, Subject } from '@/types/domain'
import { demoExamAttempts, demoFocusSessions } from './demoHistory'

export const DEMO_BANK_ID = 'bank_demo_net'
const DEMO_NET_SUBJECT = 'sub_net'

const DAY = 86_400_000
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Ngày thi trong sổ mẫu ghi cố định, qua ngày rồi thì dời cả lượt theo tuần để sổ mẫu luôn đang giữa kỳ. */
export function keepExamsAhead(subjects: readonly Subject[], now: Date): Subject[] {
  const first = subjects.flatMap((s) => (s.examDate ? [new Date(`${s.examDate}T00:00:00`).getTime()] : [])).sort((a, b) => a - b)[0]
  if (first === undefined || first - now.getTime() > 7 * DAY) return [...subjects]
  const weeks = Math.ceil((now.getTime() + 17 * DAY - first) / (7 * DAY))
  return subjects.map((s) => {
    if (!s.examDate) return s
    const d = new Date(`${s.examDate}T00:00:00`)
    return { ...s, examDate: isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + weeks * 7)) }
  })
}

function demoTasks(now: Date): StudyTask[] {
  const due = (days: number) => isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days))
  // Mã phải là UUID như việc người dùng tự thêm, không thì bản sao lưu bị từ chối
  return [
    { id: '0de00000-0000-4000-8000-000000000001', subjectId: 'sub_calc', title: 'Bài tập chương 4, câu 1 đến 12', dueDate: due(1), done: false },
    { id: '0de00000-0000-4000-8000-000000000002', subjectId: 'sub_net', title: 'Báo cáo lab bắt gói tin', dueDate: due(3), done: false },
    { id: '0de00000-0000-4000-8000-000000000003', subjectId: 'sub_eng', title: 'Viết Task 2 về giao thông công cộng', dueDate: due(6), done: false },
    { id: '0de00000-0000-4000-8000-000000000004', subjectId: 'sub_dsa', title: 'Cài cây đỏ đen', dueDate: due(-3), done: true },
  ]
}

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
  const subjects = keepExamsAhead(seed.subjects, now)
  const activeSubjects = subjects.filter((s) => !s.isArchived)
  return { ...seed, subjects, tasks: demoTasks(now), examBanks: [bank], focusSessions: demoFocusSessions(activeSubjects, now), examAttempts: demoExamAttempts(bank, now) }
}
