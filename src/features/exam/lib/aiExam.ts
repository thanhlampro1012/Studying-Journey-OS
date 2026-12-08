/**
 * Tạo đề bằng Claude — logic thuần (không gọi mạng), dùng cho CẢ HAI đường:
 *  - Cloud + có API key: Edge Function `exam-generator` gọi Claude, trả JSON theo `AiExamResultSchema`.
 *  - Chép–dán claude.ai: `buildExamPrompt` soạn prompt, người dùng dán JSON về, `parseAiExamText` đọc lại.
 *
 * TẠI SAO Claude trả dạng "phẳng" (`correctIndexes` / `correctTexts`) thay vì `correctAnswer` nhiều kiểu:
 * JSON schema đơn giản (không anyOf) thì structured outputs chắc chắn hợp lệ, và người đọc prompt cũng dễ hiểu.
 * App tự đổi sang câu hỏi chuẩn rồi validate lại bằng `ExamQuestionSchema` — KHÔNG tin đầu ra AI.
 *
 * Giữ đồng bộ với `supabase/functions/exam-generator/schema.ts` (bản JSON schema + system prompt phía server).
 */
import { z } from 'zod'
import { ExamQuestionSchema, type ExamQuestion, type NewExamBank } from '@/types/exam'

export const MAX_AI_QUESTIONS = 60

const AiQuestionSchema = z.object({
  chapterTag: z.string().trim().min(1).max(80),
  questionType: z.enum(['single_choice', 'multi_choice', 'short_answer', 'essay']),
  promptMd: z.string().trim().min(1),
  options: z.array(z.string()).default([]),
  correctIndexes: z.array(z.number().int().nonnegative()).default([]),
  correctTexts: z.array(z.string()).default([]),
  explanationMd: z.string().nullable().default(null),
  difficulty: z.number().int().min(1).max(5).catch(2),
})

export const AiExamResultSchema = z.object({
  status: z.enum(['ok', 'missing']),
  /** Yêu cầu trong form đề mà tài liệu không đủ nội dung. */
  missing: z.array(z.object({ requirement: z.string().min(1), detail: z.string().default('') })).default([]),
  title: z.string().default('').transform((s) => s.trim().slice(0, 140)),
  /** Không hợp lệ (0, quá 240...) -> null = dùng thời gian người dùng chọn. */
  timeLimitMinutes: z.number().int().min(1).max(240).nullable().catch(null),
  questions: z.array(AiQuestionSchema).max(MAX_AI_QUESTIONS).default([]),
  /** Ghi chú của Claude (vd. phần nào bị bỏ vì thiếu tài liệu). */
  notes: z.string().default(''),
})
export type AiExamResult = z.infer<typeof AiExamResultSchema>
type AiQuestion = z.infer<typeof AiQuestionSchema>

export interface ExamRequest {
  /** Mô tả form đề bằng lời (có thể trống nếu đã chọn file form đề). */
  format: string
  /** Tên file form đề (nếu có) — nằm trong danh sách tài liệu gửi kèm. */
  formatFileName: string | null
  /** Tên các tài liệu học (không gồm file form đề). */
  documentNames: string[]
  questionCount: number
  timeLimitMinutes: number
  /** Đã biết thiếu tài liệu và vẫn muốn tạo với phần đang có. */
  force: boolean
}

/** Một câu AI -> câu chuẩn của app; trả lỗi tiếng Việt nếu sai ràng buộc. */
export function aiQuestionToExam(q: AiQuestion, id: string): { ok: true; question: ExamQuestion } | { ok: false; error: string } {
  const options = q.options.map((o) => o.trim()).filter(Boolean)
  const texts = q.correctTexts.map((t) => t.trim()).filter(Boolean)
  const base = { id, chapterTag: q.chapterTag, promptMd: q.promptMd, explanationMd: q.explanationMd?.trim() || null, difficulty: q.difficulty }
  const raw =
    q.questionType === 'single_choice' ? { ...base, questionType: q.questionType, options, correctAnswer: q.correctIndexes[0] }
    : q.questionType === 'multi_choice' ? { ...base, questionType: q.questionType, options, correctAnswer: [...new Set(q.correctIndexes)].sort((a, b) => a - b) }
    : q.questionType === 'short_answer' ? { ...base, questionType: q.questionType, correctAnswer: texts.length === 1 ? texts[0] : texts }
    : { ...base, questionType: q.questionType, correctAnswer: texts.join('\n\n') }
  const parsed = ExamQuestionSchema.safeParse(raw)
  if (parsed.success) return { ok: true, question: parsed.data }
  const issue = parsed.error.issues[0]
  return { ok: false, error: issue ? `${issue.path.join('.') || 'câu hỏi'}: ${issue.message}` : 'không hợp lệ' }
}

export type AiBankResult = { ok: true; bank: NewExamBank; warnings: string[] } | { ok: false; errors: string[] }

/** Kết quả AI -> đề chưa lưu. Câu lỗi bị bỏ kèm cảnh báo; không còn câu nào thì báo lỗi. */
export function aiExamToBank(result: AiExamResult, opts: { subjectId: string | null; fallbackTitle: string; timeLimitMinutes: number }): AiBankResult {
  const warnings: string[] = []
  const questions: ExamQuestion[] = []
  result.questions.forEach((q, i) => {
    const r = aiQuestionToExam(q, `ai-${i + 1}`)
    if (r.ok) questions.push(r.question)
    else warnings.push(`Bỏ câu ${i + 1} (${r.error}).`)
  })
  if (questions.length === 0) return { ok: false, errors: ['Claude không trả về câu hỏi hợp lệ nào.', ...warnings].slice(0, 8) }
  if (result.notes.trim()) warnings.unshift(`Ghi chú của Claude: ${result.notes.trim()}`)
  return {
    ok: true,
    warnings,
    bank: {
      subjectId: opts.subjectId,
      title: (result.title || opts.fallbackTitle).slice(0, 140),
      description: 'Tạo bằng Claude từ form đề và tài liệu của bạn',
      timeLimitMinutes: result.timeLimitMinutes ?? opts.timeLimitMinutes,
      sourceType: 'imported_deck',
      questions,
    },
  }
}

/**
 * Đọc JSON người dùng dán từ claude.ai: chấp nhận cả khi có ```json ... ``` hoặc câu dẫn trước/sau.
 * Lấy từ dấu `{` đầu tiên tới `}` cuối cùng rồi validate.
 */
export function parseAiExamText(text: string): { ok: true; result: AiExamResult } | { ok: false; error: string } {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return { ok: false, error: 'Không thấy JSON trong nội dung dán vào. Hãy chép nguyên khối JSON Claude trả lời.' }
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    return { ok: false, error: 'JSON bị lỗi cú pháp (có thể chép thiếu). Hãy chép lại toàn bộ khối JSON.' }
  }
  const parsed = AiExamResultSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: `JSON không đúng định dạng đề: ${issue ? `${issue.path.join('.')}: ${issue.message}` : 'sai cấu trúc'}` }
  }
  return { ok: true, result: parsed.data }
}

/** Hướng dẫn chung cho Claude (dùng ở prompt chép–dán; server có bản tương đương trong system prompt). */
export const EXAM_RULES = [
  'Bạn là giảng viên ra đề thi cho sinh viên Việt Nam. Viết bằng tiếng Việt, giữ thuật ngữ chuyên ngành gốc.',
  'Chỉ ra câu hỏi từ nội dung trong TÀI LIỆU được cung cấp; không bịa kiến thức ngoài tài liệu.',
  'Đầu tiên đối chiếu từng yêu cầu trong FORM ĐỀ (chương/chủ đề, dạng câu, số câu, mức độ...) với tài liệu.',
  'Nếu có yêu cầu mà tài liệu không đủ nội dung để ra câu chính xác: trả status "missing", liệt kê từng yêu cầu thiếu trong "missing" (requirement + detail nói rõ cần tài liệu gì), để questions rỗng.',
  'Nếu đủ (hoặc người dùng đã cho phép tạo với phần đang có): trả status "ok", ra đúng số câu và tỉ lệ dạng câu theo form đề; phần không đủ tài liệu thì bỏ qua và ghi vào "notes".',
  'Dạng câu: single_choice (1 đáp án, correctIndexes có đúng 1 số, đánh số từ 0), multi_choice (≥2 đáp án đúng trong correctIndexes), short_answer (correctTexts liệt kê các cách viết đáp án được chấp nhận), essay (correctTexts[0] là đáp án mẫu dạng Markdown kèm ý chấm điểm).',
  'Câu trắc nghiệm có 4 phương án, phương án nhiễu hợp lý, không dùng "tất cả đều đúng". explanationMd giải thích vì sao đúng và trích chương/trang nếu có.',
  'chapterTag là tên chương hoặc chủ đề ngắn gọn. difficulty từ 1 (dễ) tới 5 (khó). Công thức viết bằng LaTeX trong $...$.',
]

const JSON_SHAPE = `{
  "status": "ok" | "missing",
  "missing": [{ "requirement": "...", "detail": "..." }],
  "title": "Tên đề",
  "timeLimitMinutes": 45,
  "questions": [{
    "chapterTag": "Chương 2 - Tầng mạng",
    "questionType": "single_choice" | "multi_choice" | "short_answer" | "essay",
    "promptMd": "Nội dung câu hỏi (Markdown)",
    "options": ["A", "B", "C", "D"],
    "correctIndexes": [1],
    "correctTexts": [],
    "explanationMd": "Giải thích",
    "difficulty": 3
  }],
  "notes": ""
}`

/** Phần mô tả yêu cầu cụ thể (dùng ở cả prompt chép–dán lẫn tin nhắn gửi server). */
export function describeRequest(req: ExamRequest): string {
  const lines = [
    `Số câu mong muốn: ${req.questionCount} (theo form đề nếu form đề nói khác). Thời gian làm bài: ${req.timeLimitMinutes} phút.`,
    '',
    'FORM ĐỀ:',
    req.format.trim() || '(không mô tả bằng lời)',
  ]
  if (req.formatFileName) lines.push(`(Chi tiết form đề nằm trong file đính kèm "${req.formatFileName}".)`)
  lines.push('', 'TÀI LIỆU:', ...(req.documentNames.length ? req.documentNames.map((n) => `- ${n}`) : ['(không có tài liệu)']))
  if (req.force) lines.push('', 'Người dùng đã biết tài liệu còn thiếu và muốn TẠO ĐỀ VỚI PHẦN ĐANG CÓ: không trả "missing", bỏ qua phần thiếu và ghi vào "notes".')
  return lines.join('\n')
}

/** Prompt đầy đủ để dán vào claude.ai (người dùng tự đính kèm file ở đó). */
export function buildExamPrompt(req: ExamRequest): string {
  const attach = [...(req.formatFileName ? [req.formatFileName] : []), ...req.documentNames]
  return [
    ...EXAM_RULES,
    '',
    describeRequest(req),
    '',
    attach.length ? `Mình sẽ đính kèm ${attach.length} file ở tin nhắn này: ${attach.join(', ')}.` : '',
    'Chỉ trả lời DUY NHẤT một khối JSON đúng cấu trúc sau, không thêm lời dẫn:',
    JSON_SHAPE,
  ].filter((l, i, all) => l !== '' || all[i - 1] !== '').join('\n')
}
