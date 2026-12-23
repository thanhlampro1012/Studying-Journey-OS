/**
 * Giao diện Sáng / Tối / Theo hệ thống.
 *
 * - Lựa chọn lưu ở localStorage (validate Zod). Script nhỏ trong index.html áp class `dark` TRƯỚC khi
 *   React chạy để không bị "nháy trắng" (FOUC) — script đó dùng cùng khóa THEME_STORAGE_KEY.
 * - Màu cụ thể nằm trong src/index.css dưới dạng biến CSS theo vai trò (--primary, --success...),
 *   nên đổi giao diện chỉ là đổi một class trên <html>, không component nào phải render lại.
 */
import { z } from 'zod'

export const THEME_STORAGE_KEY = 'studyos:theme'

export const ThemePreferenceSchema = z.enum(['system', 'light', 'dark'])
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>
export type ResolvedTheme = 'light' | 'dark'

export const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Vở trắng' },
  { value: 'dark', label: 'Bảng đen' },
  { value: 'system', label: 'Theo máy' },
]

/** Màu thanh tiêu đề PWA / thanh địa chỉ mobile, khớp --background trong index.css. */
export const THEME_COLOR: Record<ResolvedTheme, string> = { light: '#fcfdff', dark: '#1f3b33' }

export function parseThemePreference(raw: string | null): ThemePreference {
  const parsed = ThemePreferenceSchema.safeParse(raw)
  return parsed.success ? parsed.data : 'system'
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light'
  return preference
}

/** Thứ tự khi bấm nút chuyển nhanh: Sáng -> Tối -> Theo hệ thống -> Sáng. */
export function nextPreference(current: ThemePreference): ThemePreference {
  const order: ThemePreference[] = ['light', 'dark', 'system']
  return order[(order.indexOf(current) + 1) % order.length] ?? 'system'
}

/** Áp giao diện lên <html>. `animate` = chuyển màu mượt (chỉ khi người dùng chủ động đổi). */
export function applyTheme(theme: ResolvedTheme, animate = false): void {
  const root = document.documentElement
  if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-switching')
    window.setTimeout(() => root.classList.remove('theme-switching'), 260)
  }
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}
