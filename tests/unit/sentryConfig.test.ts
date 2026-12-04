import { describe, expect, it } from 'vitest'
import { MAX_BREADCRUMB_CHARS, readSentryConfig, scrubEvent, stripUrl } from '@/lib/monitoring/sentryConfig'

const DSN = 'https://abc123@o1.ingest.sentry.io/4501'

describe('Sentry — opt-in', () => {
  it('không có / để trống / sai dạng DSN -> tắt hẳn (null)', () => {
    expect(readSentryConfig({})).toBeNull()
    expect(readSentryConfig({ VITE_SENTRY_DSN: '' })).toBeNull()
    expect(readSentryConfig({ VITE_SENTRY_DSN: 'not-a-url' })).toBeNull()
    expect(readSentryConfig({ VITE_SENTRY_DSN: 'https://o1.ingest.sentry.io/4501' })).toBeNull() // thiếu public key
  })

  it('DSN hợp lệ -> bật, môi trường mặc định là production', () => {
    expect(readSentryConfig({ VITE_SENTRY_DSN: DSN })).toEqual({ dsn: DSN, environment: 'production' })
    expect(readSentryConfig({ VITE_SENTRY_DSN: DSN, VITE_APP_ENV: 'development' })?.environment).toBe('development')
  })
})

describe('Sentry — làm sạch dữ liệu trước khi gửi', () => {
  it('bỏ query string và hash khỏi URL', () => {
    expect(stripUrl('https://app.dev/reader?doc=abc&note=x#p2')).toBe('https://app.dev/reader')
    expect(stripUrl('/graph')).toBe('/graph')
  })

  it('bỏ email / ip / username, chỉ giữ id ẩn danh; bỏ cookie và header lạ', () => {
    const out = scrubEvent({
      user: { id: 'u1', email: 'sv@uni.edu', ip_address: '1.2.3.4', username: 'sv' },
      request: { url: 'https://app.dev/reader?note=bi-mat', cookies: 'sb=…', headers: { 'User-Agent': 'Edge', Authorization: 'Bearer x' } },
    })
    expect(out.user).toEqual({ id: 'u1' })
    expect(out.request).toEqual({ url: 'https://app.dev/reader', headers: { 'User-Agent': 'Edge' } })
  })

  it('cắt ngắn breadcrumb console dài (có thể chứa nội dung ghi chú) và URL trong breadcrumb điều hướng', () => {
    const long = 'x'.repeat(500)
    const out = scrubEvent({
      breadcrumbs: [
        { category: 'console', message: long },
        { category: 'navigation', message: '/reader?doc=1' },
        { category: 'ui.click', message: 'button' },
      ],
    })
    expect(out.breadcrumbs?.[0]?.message).toHaveLength(MAX_BREADCRUMB_CHARS + 1)
    expect(out.breadcrumbs?.[1]?.message).toBe('/reader')
    expect(out.breadcrumbs?.[2]?.message).toBe('button')
  })

  it('không sửa object gốc', () => {
    const event = { user: { email: 'a@b.c' } }
    scrubEvent(event)
    expect(event.user.email).toBe('a@b.c')
  })
})
