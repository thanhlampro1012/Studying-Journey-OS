/**
 * System prompt + JSON schema đầu ra cho Claude. Server giữ cố định 2 thứ này (client chỉ gửi mô tả yêu cầu
 * và tài liệu), nên key của bạn không thể bị dùng làm chatbot tự do.
 * Giữ đồng bộ với `src/features/exam/lib/aiExam.ts` (EXAM_RULES + AiExamResultSchema phía app).
 */

export const SYSTEM_PROMPT = [
  'Bạn là giảng viên ra đề thi cho sinh viên Việt Nam. Viết bằng tiếng Việt, giữ thuật ngữ chuyên ngành gốc.',
  'Chỉ ra câu hỏi từ nội dung trong các tài liệu được đính kèm; không bịa kiến thức ngoài tài liệu.',
  'Đầu tiên đối chiếu từng yêu cầu trong FORM ĐỀ (chương/chủ đề, dạng câu, số câu, mức độ...) với tài liệu.',
  'Nếu có yêu cầu mà tài liệu không đủ nội dung để ra câu chính xác: trả status "missing", liệt kê từng yêu cầu thiếu trong "missing" (requirement + detail nói rõ cần tài liệu gì), để questions rỗng.',
  'Nếu đủ (hoặc người dùng đã cho phép tạo với phần đang có): trả status "ok", ra đúng số câu và tỉ lệ dạng câu theo form đề; phần không đủ tài liệu thì bỏ qua và ghi vào "notes".',
  'Dạng câu: single_choice (1 đáp án, correctIndexes có đúng 1 số, đánh số từ 0), multi_choice (≥2 đáp án đúng trong correctIndexes), short_answer (correctTexts liệt kê các cách viết đáp án được chấp nhận), essay (correctTexts[0] là đáp án mẫu dạng Markdown kèm ý chấm điểm). Câu không phải trắc nghiệm thì options và correctIndexes rỗng; câu trắc nghiệm thì correctTexts rỗng.',
  'Câu trắc nghiệm có 4 phương án, phương án nhiễu hợp lý, không dùng "tất cả đều đúng". explanationMd giải thích vì sao đúng và nêu chương/trang nếu có.',
  'chapterTag là tên chương hoặc chủ đề ngắn gọn. difficulty từ 1 (dễ) tới 5 (khó). Công thức viết bằng LaTeX trong $...$. timeLimitMinutes là thời gian làm bài theo form đề.',
].join('\n')

const str = { type: 'string' }
const strArray = { type: 'array', items: str }

export const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['status', 'missing', 'title', 'timeLimitMinutes', 'questions', 'notes'],
  properties: {
    status: { type: 'string', enum: ['ok', 'missing'] },
    missing: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['requirement', 'detail'], properties: { requirement: str, detail: str } },
    },
    title: str,
    timeLimitMinutes: { type: 'integer' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['chapterTag', 'questionType', 'promptMd', 'options', 'correctIndexes', 'correctTexts', 'explanationMd', 'difficulty'],
        properties: {
          chapterTag: str,
          questionType: { type: 'string', enum: ['single_choice', 'multi_choice', 'short_answer', 'essay'] },
          promptMd: str,
          options: strArray,
          correctIndexes: { type: 'array', items: { type: 'integer' } },
          correctTexts: strArray,
          explanationMd: str,
          difficulty: { type: 'integer' },
        },
      },
    },
    notes: str,
  },
} as const
