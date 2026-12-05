/**
 * Soạn câu hỏi gửi sang claude.ai (bong bóng "Hỏi Claude").
 *
 * Tại sao không gọi API trực tiếp: app ngoài không được dùng tài khoản claude.ai của người dùng, còn API
 * key thì tốn phí riêng. Thay vào đó StudyOS soạn sẵn câu hỏi + ngữ cảnh, chép vào clipboard và mở
 * claude.ai, nơi bạn đã đăng nhập bằng Google. Không có gì rời khỏi máy cho tới khi bạn tự bấm gửi.
 */
export const CLAUDE_NEW_CHAT = 'https://claude.ai/new'
/** URL quá dài dễ bị trình duyệt / máy chủ cắt -> dài hơn ngưỡng thì chỉ mở trang trống, nội dung nằm trong clipboard. */
export const MAX_URL_PROMPT = 1800
export const MAX_SELECTION = 1200

export interface PromptInput {
  question: string
  /** Đang ở đâu trong app, ví dụ "Phòng luyện IELTS". */
  place: string
  /** Đoạn đang bôi đen (nếu có). */
  selection?: string
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text)

export function buildClaudePrompt({ question, place, selection }: PromptInput): string {
  const lines = [
    'Mình là sinh viên Việt Nam đang tự luyện IELTS (mục tiêu 7.0+). Hãy trả lời bằng tiếng Việt, giữ thuật ngữ tiếng Anh, giải thích ngắn gọn kèm ví dụ.',
    `Mình đang học ở: ${place}.`,
  ]
  const picked = selection?.replace(/\s+/g, ' ').trim()
  if (picked) lines.push('', 'Đoạn mình đang xem:', `"""${clip(picked, MAX_SELECTION)}"""`)
  lines.push('', `Câu hỏi: ${question.trim()}`)
  return lines.join('\n')
}

/** Link mở chat mới; câu hỏi ngắn thì điền sẵn qua `?q=`, dài thì để người dùng dán (Ctrl+V). */
export function claudeChatUrl(prompt: string): { url: string; prefilled: boolean } {
  if (prompt.length > MAX_URL_PROMPT) return { url: CLAUDE_NEW_CHAT, prefilled: false }
  return { url: `${CLAUDE_NEW_CHAT}?q=${encodeURIComponent(prompt)}`, prefilled: true }
}

/** Câu hỏi gợi ý theo tab đang mở. */
export const QUICK_QUESTIONS: Record<string, string[]> = {
  vocab: ['Giải thích từ này, cho 3 collocation và 2 câu ví dụ IELTS', 'Phân biệt các từ dễ nhầm với từ này', 'Đặt câu Speaking Part 1 dùng từ này'],
  ielts: ['Chấm và sửa đoạn này theo band descriptors', 'Vì sao đáp án này đúng?', 'Cho mình dàn ý Writing Task 2 cho đề này'],
  overview: ['Lập kế hoạch ôn từ vựng 7 ngày tới', 'Mẹo nhớ từ lâu hơn bằng spaced repetition'],
}
