/** Quyển vở của một môn: bìa màu, gáy vải, nhãn vở viết tay và một hình in nhỏ. */
import type { ReactNode } from 'react'
import type { Subject } from '@/types/domain'
import { cn } from '@/lib/cn'

const ART: ReactNode[] = [
  <><path d="M14 54V16l38 38Z" /><path d="M24 46V34l12 12Z" /><path d="M14 24h4M14 32h6M14 40h4" /></>,
  <><circle cx="36" cy="34" r="4" /><ellipse cx="36" cy="34" rx="27" ry="10" /><ellipse cx="36" cy="34" rx="27" ry="10" transform="rotate(60 36 34)" /><ellipse cx="36" cy="34" rx="27" ry="10" transform="rotate(120 36 34)" /></>,
  <><circle cx="36" cy="34" r="22" /><path d="M14 34h44M36 12v44M36 12q-20 22 0 44M36 12q20 22 0 44M18 22h36M18 46h36" /></>,
  <><path d="M36 60V14" /><path d="M36 26q-16 0-20-13 16 0 20 13ZM36 26q16 0 20-13-16 0-20 13ZM36 42q-16 0-20-13 16 0 20 13ZM36 42q16 0 20-13-16 0-20 13Z" /></>,
  <><path d="M10 46q9-26 18 0t18 0 18 0" /><path d="M10 56h54M10 12v44" /><path d="m7 17 3-6 3 6M59 53l6 3-6 3" /></>,
]

const pick = (id: string) => ART[Array.from(id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % ART.length]

export function NotebookCover({ subject, className }: { subject: Pick<Subject, 'id' | 'name' | 'code' | 'colorHex'>; className?: string }) {
  return (
    <div
      className={cn('relative aspect-[3/4] w-28 shrink-0 rounded-l-[2px] rounded-r-md shadow-[0_1px_0_rgb(0_0_0/0.35),0_8px_16px_-8px_hsl(var(--shadow-color)/0.6)]', className)}
      style={{ backgroundColor: `color-mix(in oklab, ${subject.colorHex} 74%, #1d1a3c)` }}
      aria-hidden
    >
      <span className="absolute inset-y-0 left-0 w-2.5 rounded-l-[2px] bg-black/30" />
      <span className="absolute inset-y-1 -right-[3px] w-[3px] bg-[repeating-linear-gradient(to_right,#fff_0_1px,#c4cbe2_1px_2px)]" />
      <svg viewBox="0 0 72 68" className="absolute left-1/2 top-1.5 w-[52%] -translate-x-[42%]" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {pick(subject.id)}
      </svg>
      <div className="absolute bottom-2.5 left-4 right-2 bg-white p-[2px] text-[#232048]">
        <div className="border border-[#43349c]/50 px-1 pb-1 pt-0.5 text-center">
          <p className="hand line-clamp-2 text-[0.66rem] leading-[1.75] text-[#43349c] [overflow-wrap:anywhere]">{subject.name}</p>
          {subject.code && <p className="border-t border-dotted border-[#8482ab] text-[0.62rem] leading-tight">{subject.code}</p>}
        </div>
      </div>
    </div>
  )
}
