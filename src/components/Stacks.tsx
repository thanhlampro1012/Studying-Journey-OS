/** Mấy xấp giấy đứng cạnh nhau, xấp càng cao càng nhiều. Dùng cho mọi biểu đồ cột trong sổ. */
import { cn } from '@/lib/cn'

export interface Stack {
  key: string
  label: string
  value: number
  /** Chữ ghi trên đỉnh xấp; bỏ trống thì ghi luôn con số. */
  text?: string
  /** Xấp cần để ý thì viền mực đỏ. */
  hot?: boolean
}

const sheets = (edge: string) => `bg-[repeating-linear-gradient(to_top,var(--card)_0_3px,var(${edge})_3px_4px)]`
const PAPER = `border-edge ${sheets('--edge')}`
const HOT = `border-destructive ${sheets('--destructive')}`
/** Nhiều cột hơn chừng này thì nhãn chỉ ghi cách một cột một lần cho khỏi chen nhau. */
const CROWDED = 8

export function Stacks({ items, unit, className }: { items: Stack[]; unit: string; className?: string }) {
  const max = Math.max(1, ...items.map((d) => d.value))
  const crowded = items.length > CROWDED
  return (
    <ol className={cn('flex overflow-x-clip', crowded ? 'gap-1 sm:gap-2' : 'gap-3', className)}>
      {items.map((d, i) => (
        <li key={d.key} className="flex min-w-0 flex-1 flex-col items-center text-sm">
          <span className="flex h-32 w-full flex-col items-center justify-end" aria-hidden>
            {d.value > 0 && <span className="whitespace-nowrap text-xs font-bold tabular-nums sm:text-sm">{d.text ?? d.value}</span>}
            <span className={cn('w-full max-w-12 border-x border-t', d.hot ? HOT : PAPER, d.value === 0 && 'border-t-0')} style={{ height: `${(d.value / max) * 75}%` }} />
          </span>
          <span className="w-full border-t border-foreground/60 pt-1 text-center text-muted-foreground">
            <span aria-hidden className={cn('block overflow-hidden', crowded && i % 2 === 1 && 'invisible')}>{d.label}</span>
            <span className="sr-only">{d.label}: {d.text ?? d.value} {unit}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
