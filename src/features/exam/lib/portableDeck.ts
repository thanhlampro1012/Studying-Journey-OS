/**
 * Portable Deck (contracts/portable_deck.schema.json): nhập / xuất bộ đề dạng JSON.
 *
 * TẠI SAO validate kỹ: file đề đến từ bên ngoài (bạn bè gửi, tải trên mạng) -> không tin được.
 * Zod kiểm tra từng câu, trả lỗi có vị trí ("Câu 3: đáp án trỏ tới phương án không tồn tại")
 * thay vì làm hỏng ngân hàng đề. Việc parse chạy trên Web Worker (xem deck.worker.ts) để file
 * lớn không làm đơ giao diện.
 */
import { z } from 'zod'
import { normalizeVi } from '@/lib/search'
import type { Subject } from '@/types/domain'
import { ExamQuestionSchema, type ExamBank, type ExamQuestion, type NewExamBank } from '@/types/exam'

export const MAX_DECK_BYTES = 5 * 1024 * 1024

const DeckItemSchema = z.object({
  id: z.string().min(1),
  chapterTag: z.string().min(1),
  questionType: z.enum(['single_choice', 'multi_choice', 'short_answer', 'flashcard']),
  promptMd: z.string().min(1),
  options: z.array(z.string()).optional(),
  correctAnswer: z.unknown(),
  explanationMd: z.string().optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
})

export const PortableDeckSchema = z.object({
  schemaVersion: z.literal('1.0'),
  deckType: z.enum(['exam_bank', 'flashcards']),
  title: z.string().min(2).max(140),
  subjectCode: z.string().min(1).max(32),
  timeLimitMinutes: z.number().int().min(1).max(240).optional(),
  author: z.string().optional(),
  tags: z.array(z.string()).optional(),
  items: z.array(DeckItemSchema).min(1).max(500),
})
export type PortableDeck = z.infer<typeof PortableDeckSchema>

export type DeckParseResult = { ok: true; bank: NewExamBank; warnings: string[] } | { ok: false; errors: string[] }

const formatIssues = (issues: z.core.$ZodIssue[], prefix = ''): string[] =>
  issues.slice(0, 8).map((i) => `${prefix}${i.path.length ? `${i.path.join('.')}: ` : ''}${i.message}`)

/** Câu trong deck -> câu trong ngân hàng đề. "flashcard" thành câu tự luận tự chấm. */
function itemToQuestion(item: PortableDeck['items'][number]) {
  const base = {
    id: item.id,
    chapterTag: item.chapterTag,
    promptMd: item.promptMd,
    explanationMd: item.explanationMd ?? null,
    difficulty: item.difficulty ?? 2,
  }
  if (item.questionType === 'flashcard') {
    const answer = typeof item.correctAnswer === 'string' ? item.correctAnswer : item.explanationMd
    return ExamQuestionSchema.safeParse({ ...base, questionType: 'essay', correctAnswer: answer })
  }
  return ExamQuestionSchema.safeParse({ ...base, questionType: item.questionType, options: item.options ?? [], correctAnswer: item.correctAnswer })
}

/** Văn bản JSON -> ngân hàng đề (chưa lưu). Gắn môn theo `subjectCode` khớp mã môn đã có. */
export function parseDeckText(text: string, subjects: Pick<Subject, 'id' | 'code'>[]): DeckParseResult {
  if (text.length > MAX_DECK_BYTES) return { ok: false, errors: ['File quá lớn (tối đa 5 MB).'] }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, errors: ['File không phải JSON hợp lệ.'] }
  }
  const deck = PortableDeckSchema.safeParse(raw)
  if (!deck.success) return { ok: false, errors: formatIssues(deck.error.issues) }

  const errors: string[] = []
  const questions: ExamQuestion[] = []
  const seen = new Set<string>()
  deck.data.items.forEach((item, i) => {
    if (seen.has(item.id)) errors.push(`Câu ${i + 1}: trùng id "${item.id}"`)
    seen.add(item.id)
    const q = itemToQuestion(item)
    if (q.success) questions.push(q.data)
    else errors.push(...formatIssues(q.error.issues, `Câu ${i + 1} (${item.id}): `))
  })
  if (errors.length) return { ok: false, errors: errors.slice(0, 12) }

  const code = deck.data.subjectCode.trim().toLowerCase()
  const subject = subjects.find((s) => s.code?.toLowerCase() === code)
  return {
    ok: true,
    warnings: subject ? [] : [`Chưa có môn mã "${deck.data.subjectCode}", nên đề được lưu mà không gắn môn.`],
    bank: {
      subjectId: subject?.id ?? null,
      title: deck.data.title,
      description: [deck.data.author && `Tác giả: ${deck.data.author}`, deck.data.tags?.length && `Chủ đề: ${deck.data.tags.join(', ')}`].filter(Boolean).join('. ') || null,
      timeLimitMinutes: deck.data.timeLimitMinutes ?? Math.max(5, Math.min(240, questions.length * 2)),
      sourceType: 'imported_deck',
      questions,
    },
  }
}

/** Ngân hàng đề -> Portable Deck để chia sẻ. Câu tự luận xuất thành "flashcard". */
export function bankToDeck(bank: ExamBank, subjectCode: string | null): PortableDeck {
  return {
    schemaVersion: '1.0',
    deckType: 'exam_bank',
    title: bank.title,
    subjectCode: subjectCode ?? 'GENERAL',
    timeLimitMinutes: bank.timeLimitMinutes,
    author: 'StudyOS',
    items: bank.questions.map((q) => ({
      id: q.id,
      chapterTag: q.chapterTag,
      questionType: q.questionType === 'essay' ? 'flashcard' : q.questionType,
      promptMd: q.promptMd,
      ...(q.options.length ? { options: q.options } : {}),
      correctAnswer: q.correctAnswer,
      ...(q.explanationMd ? { explanationMd: q.explanationMd } : {}),
      difficulty: q.difficulty,
    })),
  }
}

/** Tên file an toàn cho bộ đề xuất ra. */
export function deckFileName(title: string): string {
  const slug = normalizeVi(title)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return `${slug || 'deck'}.studyos-deck.json`
}
