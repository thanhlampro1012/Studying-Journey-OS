import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ALLOWED_ORIGINS,
  buildCorsHeaders,
  createCorsContext,
  isOriginAllowed,
  parseAllowedOrigins,
} from '../../supabase/functions/_shared/cors'
import {
  DEFAULT_EXAM_MODEL,
  resolveExamModel,
  shouldRefundQuota,
  vietnamDayKey,
} from '../../supabase/functions/_shared/examQuota'
import {
  LINHLAM_MSG_TYPE,
  buildIframeSandbox,
  embedOrigin,
  isTrustedEmbedOrigin,
  parseLinhLamPostMessage,
} from '@/features/english/lib/linhlamStats'

describe('Edge Functions — CORS allowlist', () => {
  it('dùng danh sách mặc định (GitHub Pages + localhost) và không bao giờ cho phép wildcard *', () => {
    expect(parseAllowedOrigins(undefined)).toEqual([...DEFAULT_ALLOWED_ORIGINS])
    expect(parseAllowedOrigins('*')).toEqual([...DEFAULT_ALLOWED_ORIGINS])
    expect(parseAllowedOrigins('*, http://evil.example, https://study.example.com/app')).toEqual([
      'https://study.example.com',
    ])
  })

  it('kiểm tra origin chính xác và phản hồi 403 với origin lạ', () => {
    const allowed = parseAllowedOrigins('https://thanhlampro1012.github.io, http://localhost:5173')
    expect(isOriginAllowed('https://thanhlampro1012.github.io', allowed)).toBe(true)
    expect(isOriginAllowed('https://evil.example', allowed)).toBe(false)

    const okHeaders = buildCorsHeaders('https://thanhlampro1012.github.io', allowed)
    expect(okHeaders['Access-Control-Allow-Origin']).toBe('https://thanhlampro1012.github.io')
    expect(okHeaders.Vary).toBe('Origin')

    const badHeaders = buildCorsHeaders('https://evil.example', allowed)
    expect(badHeaders['Access-Control-Allow-Origin']).toBeUndefined()

    const badReq = new Request('https://fn.local', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } })
    const badCtx = createCorsContext(badReq, 'https://thanhlampro1012.github.io')
    expect(badCtx.allowedRequest).toBe(false)
    expect(badCtx.preflight().status).toBe(403)

    const goodReq = new Request('https://fn.local', {
      method: 'OPTIONS',
      headers: { Origin: 'https://thanhlampro1012.github.io' },
    })
    const goodCtx = createCorsContext(goodReq, 'https://thanhlampro1012.github.io')
    expect(goodCtx.allowedRequest).toBe(true)
    expect(goodCtx.preflight().status).toBe(200)
  })
})

describe('Edge Function exam-generator — model & quota refund', () => {
  it('mặc định claude-sonnet-4-5, chặn model lỗi claude-opus-5-5 và cho phép AI_EXAM_MODEL hợp lệ', () => {
    expect(DEFAULT_EXAM_MODEL).toBe('claude-sonnet-4-5')
    expect(resolveExamModel(undefined)).toBe('claude-sonnet-4-5')
    expect(resolveExamModel('   ')).toBe('claude-sonnet-4-5')
    expect(resolveExamModel('claude-opus-5-5')).toBe('claude-sonnet-4-5')
    expect(resolveExamModel('claude-sonnet-4-5-20250929')).toBe('claude-sonnet-4-5-20250929')
  })

  it('tính ngày Việt Nam (UTC+7) khớp mốc ai_usage_take', () => {
    // 2026-12-25 18:30 UTC = 2026-12-26 01:30 UTC+7
    expect(vietnamDayKey(Date.UTC(2026, 11, 25, 18, 30, 0))).toBe('2026-12-26')
    expect(vietnamDayKey(Date.UTC(2026, 11, 25, 16, 59, 0))).toBe('2026-12-25')
  })

  it('hoàn quota khi Claude API lỗi (401/429/5xx/529/exception), không hoàn khi 200', () => {
    for (const status of [401, 408, 429, 500, 502, 503, 504, 529]) {
      expect(shouldRefundQuota(status)).toBe(true)
    }
    expect(shouldRefundQuota(new Error('network'))).toBe(true)
    expect(shouldRefundQuota(200)).toBe(false)
    expect(shouldRefundQuota(null)).toBe(false)
  })
})

describe('LinhLamEnglish iframe hardening & postMessage bridge', () => {
  const URL = 'https://thanhlampro1012.github.io/LinhLamEnglish/'
  const NOW = new Date(2026, 11, 5, 10, 0)

  it('chỉ nhận https/localhost và giữ sandbox an toàn (có allow-same-origin cho app first-party, chặn top-nav/modal)', () => {
    expect(embedOrigin(URL)).toBe('https://thanhlampro1012.github.io')
    expect(embedOrigin('http://evil.example/x')).toBeNull()
    expect(embedOrigin('javascript:alert(1)')).toBeNull()

    const sameOriginSandbox = buildIframeSandbox(URL, 'https://thanhlampro1012.github.io')
    expect(sameOriginSandbox).toContain('allow-scripts')
    expect(sameOriginSandbox).toContain('allow-same-origin')
    expect(sameOriginSandbox).not.toContain('allow-popups-to-escape-sandbox')
    expect(sameOriginSandbox).not.toContain('allow-top-navigation')
    expect(sameOriginSandbox).not.toContain('allow-modals')

    const crossOriginSandbox = buildIframeSandbox(URL, 'http://localhost:5173')
    expect(crossOriginSandbox).toContain('allow-scripts')
    expect(crossOriginSandbox).toContain('allow-same-origin')
    expect(crossOriginSandbox).not.toContain('allow-popups-to-escape-sandbox')

    const invalidSandbox = buildIframeSandbox('javascript:alert(1)', 'https://thanhlampro1012.github.io')
    expect(invalidSandbox).not.toContain('allow-same-origin')
  })

  it('xác thực chặt event.origin cho cầu postMessage', () => {
    expect(isTrustedEmbedOrigin('https://thanhlampro1012.github.io', URL)).toBe(true)
    expect(isTrustedEmbedOrigin('https://evil.example', URL)).toBe(false)
    expect(isTrustedEmbedOrigin('null', URL)).toBe(false)

    const payload = {
      type: LINHLAM_MSG_TYPE,
      stats: {
        dueNow: 4,
        learned: 30,
        streak: 5,
        today: { reviews: 12, correct: 10, wrong: 2, newWords: 3 },
        lastDays: [{ day: '2026-12-05', reviews: 12, newWords: 3 }],
      },
    }
    expect(parseLinhLamPostMessage(payload, 'https://evil.example', URL, NOW)).toBeNull()
    expect(parseLinhLamPostMessage(payload, 'https://thanhlampro1012.github.io', URL, NOW)?.dueNow).toBe(4)

    const snapshotPayload = {
      type: LINHLAM_MSG_TYPE,
      snapshot: {
        v: 5,
        progress: { w1: [1, NOW.getTime() - 1000, 2, 1, 1, NOW.getTime() - 1000] },
        mine: [],
        dailyDev: { d1: { '2026-12-05': { r: 3, ok: 3, bad: 0, nw: 1 } } },
      },
    }
    const parsedSnap = parseLinhLamPostMessage(snapshotPayload, 'https://thanhlampro1012.github.io', URL, NOW)
    expect(parsedSnap).toMatchObject({ dueNow: 1, learned: 1, streak: 1 })
  })
})
