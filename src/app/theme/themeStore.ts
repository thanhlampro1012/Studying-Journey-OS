/** Store giao diện (Zustand): đọc/lưu lựa chọn, theo dõi giao diện hệ điều hành khi chọn "Theo hệ thống". */
import { create } from 'zustand'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  nextPreference,
  parseThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from '@/lib/theme'

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system' // localStorage bị chặn
  }
}

interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
  setPreference: (p: ThemePreference) => void
  cycle: () => void
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const preference = readPreference()
  return {
    preference,
    resolved: resolveTheme(preference, media().matches),
    setPreference: (p) => {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, p)
      } catch {
        /* vẫn đổi trong phiên hiện tại */
      }
      const resolved = resolveTheme(p, media().matches)
      applyTheme(resolved, true)
      set({ preference: p, resolved })
    },
    cycle: () => get().setPreference(nextPreference(get().preference)),
  }
})

/** Gọi một lần lúc khởi động: áp giao diện + nghe hệ điều hành đổi sáng/tối. */
export function initTheme(): void {
  applyTheme(useThemeStore.getState().resolved)
  media().addEventListener('change', (e) => {
    const { preference } = useThemeStore.getState()
    if (preference !== 'system') return
    const resolved = resolveTheme('system', e.matches)
    applyTheme(resolved, true)
    useThemeStore.setState({ resolved })
  })
}
