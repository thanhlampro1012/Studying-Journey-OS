import { describe, expect, it } from 'vitest'
import { buildDriveAuthUrl, createState, DRIVE_SCOPE, driveRedirectUri, readCallback, STATE_TTL_MS } from '@/features/drive/lib/driveOAuth'
import { readGoogleClientId } from '@/lib/env'

const T0 = 1_800_000_000_000
const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => i)
const pending = createState(bytes, T0)

describe('driveOAuth — bước trình duyệt của Authorization Code Flow', () => {
  it('redirect URI theo đúng đường dẫn con của GitHub Pages', () => {
    expect(driveRedirectUri('https://x.github.io', '/Studying-Journey-OS/')).toBe('https://x.github.io/Studying-Journey-OS/drive-callback')
    expect(driveRedirectUri('http://localhost:5173', '/')).toBe('http://localhost:5173/drive-callback')
  })

  it('state: 32 byte ngẫu nhiên dạng hex', () => {
    expect(pending.state).toMatch(/^[0-9a-f]{64}$/)
  })

  it('URL xin quyền: code flow, offline (refresh token), chỉ quyền đọc, có state', () => {
    const url = new URL(buildDriveAuthUrl({ clientId: 'cid.apps.googleusercontent.com', redirectUri: 'https://app/drive-callback', state: pending.state }))
    expect(url.origin).toBe('https://accounts.google.com')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: DRIVE_SCOPE,
      state: pending.state,
    })
    expect(DRIVE_SCOPE).toContain('readonly')
  })

  it('callback hợp lệ -> trả code', () => {
    expect(readCallback(`?code=abc&state=${pending.state}`, pending, T0 + 1000)).toEqual({ ok: true, code: 'abc' })
  })

  it('chặn: state sai (CSRF), quá hạn, đã dùng, người dùng từ chối, thiếu code', () => {
    expect(readCallback(`?code=abc&state=${'0'.repeat(64)}`, pending, T0)).toMatchObject({ ok: false, reason: expect.stringContaining('không khớp') })
    expect(readCallback(`?code=abc&state=${pending.state}`, pending, T0 + STATE_TTL_MS + 1)).toMatchObject({ ok: false, reason: expect.stringContaining('10 phút') })
    expect(readCallback(`?code=abc&state=${pending.state}`, null, T0)).toMatchObject({ ok: false })
    expect(readCallback('?error=access_denied', pending, T0)).toMatchObject({ ok: false, reason: expect.stringContaining('từ chối') })
    expect(readCallback(`?state=${pending.state}`, pending, T0)).toMatchObject({ ok: false, reason: expect.stringContaining('mã xác thực') })
  })

  it('Client ID: thiếu hoặc còn giá trị mẫu -> tắt tính năng Drive', () => {
    expect(readGoogleClientId({ VITE_GOOGLE_CLIENT_ID: '123-abc.apps.googleusercontent.com' })).toBe('123-abc.apps.googleusercontent.com')
    expect(readGoogleClientId({ VITE_GOOGLE_CLIENT_ID: 'your-google-oauth-client-id.apps.googleusercontent.com' })).toBeNull()
    expect(readGoogleClientId({})).toBeNull()
  })
})
