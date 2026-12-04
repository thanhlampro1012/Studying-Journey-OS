/**
 * Bước trình duyệt của Google OAuth (Authorization Code Flow) — hàm thuần, có unit test.
 *
 * TẠI SAO Code Flow (không phải lấy access_token thẳng ở trình duyệt): chỉ Code Flow cho Refresh Token,
 * và Refresh Token phải nằm ở server (CLAUDE.md). Trình duyệt chỉ cầm `code` dùng một lần, gửi cho Edge
 * Function đổi lấy token bằng Client Secret mà trình duyệt không bao giờ thấy.
 *
 * `state` chống CSRF: một trang khác không thể lừa app nhận code của tài khoản Google kẻ tấn công,
 * vì code chỉ được chấp nhận khi `state` trả về khớp giá trị ngẫu nhiên app vừa tạo (lưu sessionStorage,
 * hết hạn sau 10 phút). `state` không phải bí mật lâu dài nên lưu sessionStorage là đủ.
 */
import { z } from 'zod'

/** Chỉ đọc: liệt kê PDF + tải về để đọc. App không bao giờ sửa/xóa file trên Drive. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly'
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
export const STATE_TTL_MS = 10 * 60_000
export const STATE_KEY = 'studyos.driveOAuthState'

export const PendingStateSchema = z.object({ state: z.string().regex(/^[0-9a-f]{64}$/), createdAt: z.number() })
export type PendingState = z.infer<typeof PendingStateSchema>

/** `https://x.github.io` + `/Studying-Journey-OS/` -> `https://x.github.io/Studying-Journey-OS/drive-callback`. */
export function driveRedirectUri(origin: string, baseUrl: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return `${origin}${base}drive-callback`
}

export function createState(randomBytes: (n: number) => Uint8Array, now: number): PendingState {
  const state = Array.from(randomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('')
  return { state, createdAt: now }
}

export function buildDriveAuthUrl(p: { clientId: string; redirectUri: string; state: string }): string {
  const params = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline', // xin Refresh Token
    prompt: 'consent', // luôn cấp Refresh Token mới, kể cả khi đã từng đồng ý
    include_granted_scopes: 'true',
    state: p.state,
  })
  return `${AUTH_URL}?${params.toString()}`
}

export type CallbackResult = { ok: true; code: string } | { ok: false; reason: string }

/** Đọc `?code=&state=` Google trả về và đối chiếu với `state` đã lưu. */
export function readCallback(search: string, stored: unknown, now: number): CallbackResult {
  const params = new URLSearchParams(search)
  const error = params.get('error')
  if (error === 'access_denied') return { ok: false, reason: 'Bạn đã từ chối cấp quyền Google Drive.' }
  if (error) return { ok: false, reason: `Google báo lỗi: ${error.slice(0, 80)}` }
  const pending = PendingStateSchema.safeParse(stored)
  if (!pending.success) return { ok: false, reason: 'Phiên kết nối không hợp lệ hoặc đã dùng. Hãy bấm kết nối lại.' }
  if (now - pending.data.createdAt > STATE_TTL_MS) return { ok: false, reason: 'Phiên kết nối đã quá 10 phút. Hãy bấm kết nối lại.' }
  if (params.get('state') !== pending.data.state) return { ok: false, reason: 'Mã bảo vệ (state) không khớp, đã chặn để an toàn.' }
  const code = params.get('code')
  if (!code) return { ok: false, reason: 'Google không trả về mã xác thực.' }
  return { ok: true, code }
}
