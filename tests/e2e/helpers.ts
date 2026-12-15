import { expect, type Page } from '@playwright/test'

export const mockHost = 'https://studyos-e2e.invalid'

export async function cloudSession(page: Page, state?: string, userId = '01010101-0101-4101-8101-010101010101') {
  const expires = Math.floor(Date.now() / 1000) + 3600
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const jwt = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: userId, exp: expires, role: 'authenticated' }), 'dGVzdA'].join('.')
  await page.addInitScript((fixture) => {
    localStorage.setItem('studyos.dataMode', 'cloud')
    localStorage.setItem('sb-studyos-e2e-auth-token', JSON.stringify({
      access_token: fixture.jwt, refresh_token: 'test-only', expires_at: fixture.expires, expires_in: 3600, token_type: 'bearer',
      user: { id: fixture.userId, aud: 'authenticated', email: 'student@example.test', app_metadata: {}, user_metadata: {} },
    }))
    if (fixture.state) sessionStorage.setItem('studyos.driveOAuthState', JSON.stringify({ state: fixture.state, createdAt: Date.now() }))
  }, { jwt, expires, userId, state })
}

/** Mỗi test có browser context mới = IndexedDB/localStorage trống -> bắt đầu từ màn hình chào như người lạ. */
export async function enterDemo(page: Page, { tour = false }: { tour?: boolean } = {}) {
  if (!tour) {
    // Tắt sẵn Recruiter Tour để thẻ tour không che nút trong các luồng khác
    await page.addInitScript(() =>
      localStorage.setItem('studyos:recruiter-tour', JSON.stringify({ status: 'dismissed', done: [], startedAt: null, finishedAt: null })),
    )
  }
  await page.goto('./')
  await page.getByRole('button', { name: /Trải nghiệm Demo/ }).click()
  await expect(page.getByRole('heading', { name: 'Môn học học kỳ này' })).toBeVisible()
}

/** Đồng hồ trên Focus Dock ("24:58") -> số giây còn lại. */
export async function dockSeconds(page: Page): Promise<number> {
  const text = (await page.locator('footer[aria-label="Focus Dock"] p.font-mono').innerText()).trim()
  const [m, s] = text.split(':').map(Number)
  return (m ?? 0) * 60 + (s ?? 0)
}
