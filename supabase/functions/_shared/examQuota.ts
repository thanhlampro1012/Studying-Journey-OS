/**
 * Quy tắc chọn model Claude và quyết định hoàn lượt (refund quota) cho Edge Function `exam-generator`.
 * Tách thành hàm thuần để Vitest kiểm tra được không cần gọi mạng hay Deno runtime.
 */

export const DEFAULT_EXAM_MODEL = 'claude-sonnet-4-5'
export const REFUNDABLE_HTTP_STATUSES = new Set([400, 401, 403, 404, 408, 429, 500, 502, 503, 504, 529])

/** Model mặc định hợp lệ, cho phép ghi đè qua biến môi trường AI_EXAM_MODEL. */
export function resolveExamModel(envModel?: string | null): string {
  const trimmed = envModel?.trim()
  if (!trimmed || trimmed === 'claude-opus-5-5') return DEFAULT_EXAM_MODEL
  return trimmed
}

/** Ngày hiện tại theo giờ Việt Nam (UTC+7), khớp với `ai_usage_take` trong SQL 008/010. */
export function vietnamDayKey(nowMs: number = Date.now()): string {
  return new Date(nowMs + 7 * 3600_000).toISOString().slice(0, 10)
}

/**
 * Hoàn lại 1 lượt tạo đề mỗi khi phía Claude / hạ tầng thất bại (401, 429, 5xx, 529 overloaded, timeout, lỗi mạng...)
 * để sinh viên không bị trừ oan lượt khi server lỗi.
 */
export function shouldRefundQuota(statusOrError: number | unknown): boolean {
  if (typeof statusOrError === 'number') return statusOrError >= 500 || REFUNDABLE_HTTP_STATUSES.has(statusOrError)
  return statusOrError != null
}
