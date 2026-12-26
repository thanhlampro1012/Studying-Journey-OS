/**
 * Helper CORS dùng chung cho mọi Supabase Edge Function.
 * Thay wildcard `*` bằng danh sách origin được phép (đọc từ biến môi trường ALLOWED_ORIGINS,
 * mặc định GitHub Pages của StudyOS + localhost phát triển/preview).
 *
 * Thuần TypeScript (không phụ thuộc trực tiếp vào Deno global) để Vitest test trực tiếp được.
 */

export const DEFAULT_ALLOWED_ORIGINS: readonly string[] = [
  'https://thanhlampro1012.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:4174',
  'http://127.0.0.1:4174',
]

function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '*') return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1'))) {
      return null
    }
    return url.origin
  } catch {
    return null
  }
}

/**
 * Đọc danh sách origin hợp lệ từ chuỗi cấu hình `ALLOWED_ORIGINS` (ngăn cách dấu phẩy).
 * Bỏ qua wildcard `*` và URL sai định dạng; nếu trống thì dùng danh sách mặc định.
 */
export function parseAllowedOrigins(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [...DEFAULT_ALLOWED_ORIGINS]
  const parsed = raw
    .split(',')
    .map(normalizeOrigin)
    .filter((v): v is string => v !== null)
  return parsed.length > 0 ? [...new Set(parsed)] : [...DEFAULT_ALLOWED_ORIGINS]
}

export function isOriginAllowed(origin: string | null, allowed: readonly string[]): boolean {
  if (!origin) return false
  const normalized = normalizeOrigin(origin)
  return normalized !== null && allowed.includes(normalized)
}

export function buildCorsHeaders(origin: string | null, allowed: readonly string[]): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (origin && isOriginAllowed(origin, allowed)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  return headers
}

/** Tạo bộ trả lời CORS gắn đúng với request hiện tại. */
export function createCorsContext(req: Request, allowedEnv?: string | null) {
  const allowed = parseAllowedOrigins(allowedEnv)
  const origin = req.headers.get('Origin')
  const headers = buildCorsHeaders(origin, allowed)
  const allowedRequest = !origin || isOriginAllowed(origin, allowed)

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...headers, 'Content-Type': 'application/json' },
    })

  const preflight = () =>
    allowedRequest
      ? new Response('ok', { status: 200, headers })
      : new Response(JSON.stringify({ error: 'Origin không được phép' }), {
          status: 403,
          headers: { Vary: 'Origin', 'Content-Type': 'application/json' },
        })

  return { headers, allowedRequest, json, preflight }
}
