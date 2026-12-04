/**
 * Cấu hình Sentry (theo dõi lỗi) — logic thuần, test được, KHÔNG import SDK.
 *
 * Opt-in: chỉ bật khi có `VITE_SENTRY_DSN` hợp lệ. Không có DSN -> app không tải SDK, không gửi gì.
 * DSN là khóa CÔNG KHAI (chỉ cho phép GỬI lỗi vào project, không đọc được dữ liệu) nên được phép nằm ở Frontend.
 * Quyền riêng tư: trước khi gửi, `scrubEvent` xóa thông tin người dùng (email, IP), query string trên URL
 * và cắt ngắn breadcrumb console — StudyOS chứa ghi chú cá nhân, không để lọt ra ngoài.
 */
import { z } from 'zod'

const SentryEnvSchema = z.object({
  VITE_SENTRY_DSN: z
    .url()
    .refine((v) => /^https:\/\/[^@\s]+@[^/\s]+\/\d+$/.test(v), 'DSN phải có dạng https://<key>@<host>/<project-id>'),
  VITE_APP_ENV: z.string().min(1).optional(),
})

export interface SentryConfig {
  dsn: string
  environment: string
}

export function readSentryConfig(env: Record<string, unknown>): SentryConfig | null {
  const parsed = SentryEnvSchema.safeParse(env)
  if (!parsed.success) return null
  return { dsn: parsed.data.VITE_SENTRY_DSN, environment: parsed.data.VITE_APP_ENV ?? 'production' }
}

/** Phần sự kiện Sentry mà ta đụng tới (khai báo tối thiểu để không phụ thuộc kiểu của SDK). */
export interface ScrubbableEvent {
  user?: Record<string, unknown>
  request?: { url?: string; query_string?: unknown; cookies?: unknown; headers?: Record<string, string> }
  breadcrumbs?: { category?: string; message?: string }[]
}

export const MAX_BREADCRUMB_CHARS = 120

/** Bỏ query string + hash: `?note=...`, `?doc=...` có thể lộ id/tiêu đề tài liệu. */
export function stripUrl(url: string): string {
  const cut = url.search(/[?#]/)
  return cut === -1 ? url : url.slice(0, cut)
}

/** Làm sạch sự kiện trước khi gửi. Trả về object MỚI, không sửa object gốc. */
export function scrubEvent<E extends ScrubbableEvent>(event: E): E {
  const next: E = { ...event }
  if (event.user) {
    // chỉ giữ id ẩn danh (nếu có) — bỏ email, username, ip_address
    const id = typeof event.user.id === 'string' ? event.user.id : undefined
    next.user = id ? { id } : {}
  }
  if (event.request) {
    const { url, headers } = event.request
    next.request = {
      ...(url ? { url: stripUrl(url) } : {}),
      ...(headers?.['User-Agent'] ? { headers: { 'User-Agent': headers['User-Agent'] } } : {}),
    }
  }
  if (event.breadcrumbs) {
    next.breadcrumbs = event.breadcrumbs.map((b) =>
      b.category === 'console' && b.message && b.message.length > MAX_BREADCRUMB_CHARS
        ? { ...b, message: `${b.message.slice(0, MAX_BREADCRUMB_CHARS)}…` }
        : b.category === 'navigation' || b.category === 'fetch' || b.category === 'xhr'
          ? scrubUrlCrumb(b)
          : b,
    )
  }
  return next
}

function scrubUrlCrumb<B extends { message?: string; data?: unknown }>(b: B): B {
  const data = b.data && typeof b.data === 'object' ? { ...(b.data as Record<string, unknown>) } : undefined
  if (data) for (const k of ['url', 'from', 'to']) if (typeof data[k] === 'string') data[k] = stripUrl(data[k] as string)
  return { ...b, ...(b.message ? { message: stripUrl(b.message) } : {}), ...(data ? { data } : {}) }
}
