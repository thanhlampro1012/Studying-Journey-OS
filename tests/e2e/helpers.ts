import { expect, type Page } from '@playwright/test'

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
