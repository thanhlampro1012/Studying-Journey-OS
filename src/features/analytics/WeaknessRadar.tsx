/**
 * Biểu đồ mạng nhện điểm yếu: mỗi trục là một môn, 3 lớp chồng lên nhau (độ phủ chương, thi thử,
 * trí nhớ SM-2). Lớp nào "lõm" vào ở trục nào = môn đó hụt ở mặt đó. SVG thuần, không thư viện.
 */
import { useState } from 'react'
import { READINESS_LABEL, type ReadinessPart } from '@/lib/readiness'
import { cn } from '@/lib/cn'
import { RADAR_SERIES, polar, radarPolygon, weakestSpot } from './lib/radar'
import type { SubjectReadiness } from './useAnalytics'

// Khung rộng hơn bán kính để nhãn trục trái/phải không bị cắt
const W = 400
const H = 320
const CX = W / 2
const CY = H / 2
const R = 112
const COLORS: Record<ReadinessPart, string> = {
  coverage: 'var(--violet)',
  exam: 'var(--primary)',
  stability: 'var(--success)',
}

export function WeaknessRadar({ items: input }: { items: SubjectReadiness[] }) {
  const [focus, setFocus] = useState<ReadinessPart | null>(null)
  // Thứ tự trục cố định theo mã môn (danh sách vào được sắp theo điểm -> trục sẽ nhảy chỗ khi điểm đổi)
  const items = [...input].sort((a, b) => (a.subject.code ?? a.subject.name).localeCompare(b.subject.code ?? b.subject.name))
  if (items.length < 3) {
    return <p className="text-sm text-muted-foreground">Cần ít nhất 3 môn đang học để vẽ bản đồ (hiện có {items.length}).</p>
  }
  const n = items.length
  const weak = weakestSpot(items)

  return (
    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,26rem)_1fr]">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[26rem]" role="img" aria-label="Bản đồ điểm yếu theo môn học">
        {/* lưới 4 vòng 25/50/75/100% */}
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <polygon key={k} points={radarPolygon(Array.from({ length: n }, () => k), R, CX, CY)} fill="none" stroke="var(--border)" strokeWidth={1} />
        ))}
        {items.map((it, i) => {
          const end = polar(i, n, R, CX, CY)
          const label = polar(i, n, R + 18, CX, CY)
          const anchor = Math.abs(label.x - CX) < 4 ? 'middle' : label.x > CX ? 'start' : 'end'
          return (
            <g key={it.subject.id}>
              <line x1={CX} y1={CY} x2={end.x} y2={end.y} stroke="var(--border)" strokeWidth={1} />
              <text x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="middle" className="fill-muted-foreground text-[13px] font-medium">
                {it.subject.code ?? it.subject.name.slice(0, 10)}
              </text>
            </g>
          )
        })}
        {RADAR_SERIES.map(({ part, label }) => {
          const dim = focus !== null && focus !== part
          const values = items.map((it) => it.readiness.parts[part])
          return (
            <g key={part}>
            {values.every((v) => v !== null) && <polygon
              points={radarPolygon(values, R, CX, CY)}
              fill={COLORS[part]}
              fillOpacity={dim ? 0.03 : 0.14}
              stroke={COLORS[part]}
              strokeOpacity={dim ? 0.25 : 1}
              strokeWidth={focus === part ? 2.5 : 1.5}
              strokeLinejoin="round"
              className="transition-[fill-opacity,stroke-opacity] duration-200"
            />}
            {/* chấm ở đỉnh: rê chuột xem số chính xác */}
            {values.map((v, i) => {
              if (v === null) return null
              const p = polar(i, n, Math.min(1, v) * R, CX, CY)
              const it = items[i]
              return (
                <circle key={i} cx={p.x} cy={p.y} r={dim ? 2 : 3.5} fill={COLORS[part]} opacity={dim ? 0.3 : 1}>
                  <title>{`${it?.subject.name}: ${label} ${it?.readiness.parts[part] === null ? 'chưa có' : Math.round(v * 100) + '%'}`}</title>
                </circle>
              )
            })}
            </g>
          )
        })}
      </svg>

      <div className="space-y-3 text-sm">
        <ul className="space-y-1">
          {RADAR_SERIES.map(({ part, label }) => (
            <li key={part}>
              <button
                type="button"
                onMouseEnter={() => setFocus(part)}
                onMouseLeave={() => setFocus(null)}
                onFocus={() => setFocus(part)}
                onBlur={() => setFocus(null)}
                className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-secondary', focus === part && 'bg-secondary')}
              >
                <span className="size-2.5 rounded-sm" style={{ backgroundColor: COLORS[part] }} aria-hidden />
                {label}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {items.map((it) => (
            <li key={it.subject.id} className="truncate">
              <span className="font-mono">{it.subject.code ?? '—'}</span> · {it.subject.name}
            </li>
          ))}
        </ul>
        {weak && (
          <p className="rounded-lg border border-border bg-background p-2.5 text-xs">
            Lỗ hổng lớn nhất: <strong>{READINESS_LABEL[weak.part]}</strong> của <strong>{weak.subjectName}</strong> (
            {Math.round(weak.value * 100)}%).
          </p>
        )}
      </div>
    </div>
  )
}
