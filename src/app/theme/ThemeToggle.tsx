/** Nút chọn giao diện: 3 lựa chọn dạng segmented control (Sáng · Tối · Hệ thống). */
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { THEME_OPTIONS, type ThemePreference } from '@/lib/theme'
import { useThemeStore } from './themeStore'

const ICONS: Record<ThemePreference, LucideIcon> = { light: Sun, dark: Moon, system: Monitor }

export function ThemeToggle() {
  const preference = useThemeStore((s) => s.preference)
  const setPreference = useThemeStore((s) => s.setPreference)

  return (
    <div role="radiogroup" aria-label="Giao diện" className="flex rounded-lg border border-border bg-background p-0.5">
      {THEME_OPTIONS.map((o) => {
        const Icon = ICONS[o.value]
        const active = preference === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.label}
            onClick={() => setPreference(o.value)}
            className={cn(
              'press-icon grid flex-1 place-items-center rounded-md py-1',
              active ? 'bg-secondary text-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className={cn('size-3.5', active && 'animate-pop')} aria-hidden />
            <span className="sr-only">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
