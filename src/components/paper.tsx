/** Những mảnh giấy dùng chung: tựa trang viết tay, tờ giấy, dòng trống. */
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Tựa trang viết bằng chữ tay, nằm thẳng trên giấy ô ly. `note` là một câu nói rõ trang này để làm gì. */
export function PageTitle({ children, note, actions }: { children: ReactNode; note?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="hand text-[1.625rem] text-primary sm:text-3xl">{children}</h1>
        {note && <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{note}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 print:hidden">{actions}</div>}
    </header>
  )
}

/** Tờ giấy đặt lên trang vở. */
export function Sheet({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('rounded-md border border-border bg-card shadow-sheet', className)} {...rest}>
      {children}
    </section>
  )
}

/** Chỗ trống có lời chỉ việc, không phải khung nét đứt vô hồn. */
export function BlankPage({ title, level: Heading = 'h2', children, action }: { title: string; level?: 'h1' | 'h2'; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="ruled border-l-2 border-margin-line bg-card px-6 pb-8 pt-1 leading-9">
      <Heading className="hand text-lg leading-9 text-primary">{title}</Heading>
      {children && <div className="text-sm leading-9 text-muted-foreground">{children}</div>}
      {action && <div className="mt-2 leading-normal">{action}</div>}
    </div>
  )
}

export const button = {
  main: 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50',
  plain: 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-edge bg-card px-3 py-1.5 text-sm font-medium hover:bg-secondary disabled:opacity-50',
  quiet: 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-primary hover:bg-secondary disabled:opacity-50',
} as const

/** Dấu hoa năm cánh như cô giáo đóng vào vở. */
export function FlowerStamp({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('stamp-in text-destructive', className)} fill="currentColor" aria-hidden>
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="16" cy="8.6" rx="4.7" ry="6.2" transform={`rotate(${a} 16 16)`} />)}
      <circle cx="16" cy="16" r="3.6" fill="var(--card)" />
      <circle cx="16" cy="16" r="1.7" />
    </svg>
  )
}
