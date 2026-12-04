/**
 * Theo dõi lỗi (opt-in). Không có DSN -> mọi hàm ở đây là no-op, SDK Sentry không bao giờ được tải.
 * Có DSN -> import động `@sentry/react` (chunk riêng, không làm nặng lần tải đầu).
 * Lỗi xảy ra trước khi SDK tải xong được giữ trong hàng đợi nhỏ rồi gửi bù.
 */
import { readSentryConfig, scrubEvent, type ScrubbableEvent } from './sentryConfig'

type SentryModule = typeof import('@sentry/react')

const config = readSentryConfig(import.meta.env)
export const isMonitoringEnabled = config !== null

const MAX_QUEUE = 10
let sentry: SentryModule | null = null
const queue: { error: unknown; extra?: Record<string, string> }[] = []

export function initMonitoring(): void {
  // Vite thay `import.meta.env.VITE_SENTRY_DSN` bằng hằng số lúc build -> build không có DSN thì Rollup
  // bỏ hẳn nhánh import() bên dưới: chunk Sentry không được tạo, không nằm trong precache của PWA.
  if (!import.meta.env.VITE_SENTRY_DSN) return
  if (!config) return
  void import('@sentry/react')
    .then((mod) => {
      mod.init({
        dsn: config.dsn,
        environment: config.environment,
        release: `studyos@${__APP_VERSION__}`,
        // Không thu thập gì cá nhân: user, cookie, header, body, query string (scrubEvent là lớp chặn thứ hai)
        dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
        tracesSampleRate: 0, // chỉ bắt lỗi, không đo hiệu năng (tiết kiệm quota gói miễn phí)
        beforeSend: (event) => scrubEvent(event as ScrubbableEvent) as typeof event,
      })
      sentry = mod
      for (const item of queue.splice(0)) send(mod, item.error, item.extra)
    })
    .catch(() => {
      /* bị chặn bởi adblock / offline: app vẫn chạy bình thường */
    })
}

function send(mod: SentryModule, error: unknown, extra?: Record<string, string>) {
  mod.captureException(error, extra ? { extra } : undefined)
}

/** Báo một lỗi đã bắt được (vd. từ Error Boundary). */
export function reportError(error: unknown, extra?: Record<string, string>): void {
  if (!config) return
  if (sentry) send(sentry, error, extra)
  else if (queue.length < MAX_QUEUE) queue.push({ error, extra })
}
