/** Chọn mặt giấy: vở trắng, bảng đen hoặc theo máy. */
import { cn } from '@/lib/cn'
import { THEME_OPTIONS } from '@/lib/theme'
import { useThemeStore } from './themeStore'

export function ThemeToggle() {
  const preference = useThemeStore((s) => s.preference)
  const setPreference = useThemeStore((s) => s.setPreference)
  return (
    <div role="radiogroup" aria-label="Giao diện" className="flex rounded-md border border-cover-line p-0.5">
      {THEME_OPTIONS.map((o) => {
        const active = preference === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(o.value)}
            className={cn('grow whitespace-nowrap rounded-sm px-1 py-1 text-xs', active ? 'bg-cover-foreground font-semibold text-cover' : 'text-cover-muted hover:text-cover-foreground')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
