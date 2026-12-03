/**
 * Vẽ Knowledge Graph bằng SVG (vài trăm nút là thoải mái, lại sắc nét khi zoom và chọn được bằng Tab).
 * - Kéo nền để di chuyển, lăn chuột / nút +/- để phóng to quanh con trỏ.
 * - Rê chuột hoặc Tab tới một nút: nút đó + hàng xóm trực tiếp sáng lên, phần còn lại mờ đi.
 * - Enter / bấm: mở ghi chú, lỗi sai hoặc môn tương ứng.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Maximize2, Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Point } from './lib/forceLayout'
import { adjacency, type GraphNode, type KnowledgeGraph } from './lib/graphModel'
import { GRAPH_VIEWBOX } from './useGraphLayout'

interface View {
  x: number
  y: number
  k: number
}
const IDENTITY: View = { x: 0, y: 0, k: 1 }
const clampK = (k: number) => Math.min(4, Math.max(0.4, k))

const radius = (n: GraphNode) => (n.kind === 'subject' ? 13 : n.kind === 'note' ? 5 + Math.min(n.degree, 6) : 5)
const short = (s: string, max = 26) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

const KIND_LABEL: Record<GraphNode['kind'], string> = {
  subject: 'Môn học',
  note: 'Ghi chú',
  ghost: 'Ghi chú chưa viết',
  mistake: 'Lỗi sai',
}

interface Props {
  graph: Pick<KnowledgeGraph, 'nodes' | 'edges'>
  positions: Map<string, Point>
  colorOf: (subjectId: string | null) => string | null
  onOpen: (node: GraphNode) => void
}

export function GraphCanvas({ graph, positions, colorOf, onOpen }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [view, setView] = useState<View>(IDENTITY)
  const [active, setActive] = useState<string | null>(null)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const [dragging, setDragging] = useState(false)
  const adj = useMemo(() => adjacency(graph), [graph])
  const lit = useMemo(() => (active ? new Set([active, ...(adj.get(active) ?? [])]) : null), [active, adj])

  // Tọa độ màn hình -> tọa độ viewBox (chưa áp pan/zoom)
  const toSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return { x: 0, y: 0 }
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
    return { x: p.x, y: p.y }
  }

  const zoomAt = (factor: number, at: { x: number; y: number }) =>
    setView((v) => {
      const k = clampK(v.k * factor)
      return { k, x: at.x - (at.x - v.x) * (k / v.k), y: at.y - (at.y - v.y) * (k / v.k) }
    })

  // onWheel của React là passive (không preventDefault được) -> gắn listener thủ công
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const ctm = svg.getScreenCTM()
      if (!ctm) return
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
      const factor = Math.exp(-e.deltaY * 0.0015)
      setView((v) => {
        const k = clampK(v.k * factor)
        return { k, x: p.x - (p.x - v.x) * (k / v.k), y: p.y - (p.y - v.y) * (k / v.k) }
      })
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-node]')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toSvg(e.clientX, e.clientY)
    drag.current = { x: p.x, y: p.y, view }
    setDragging(true)
  }
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    const p = toSvg(e.clientX, e.clientY)
    setView({ ...d.view, x: d.view.x + p.x - d.x, y: d.view.y + p.y - d.y })
  }
  const endDrag = () => {
    drag.current = null
    setDragging(false)
  }

  const center = { x: GRAPH_VIEWBOX.width / 2, y: GRAPH_VIEWBOX.height / 2 }
  const dim = (key: string) => lit !== null && !lit.has(key)

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-background/60">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${GRAPH_VIEWBOX.width} ${GRAPH_VIEWBOX.height}`}
        className={cn('block h-[min(68vh,640px)] w-full touch-none select-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-label="Đồ thị tri thức: môn học, ghi chú và lỗi sai"
        role="group"
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`} className="animate-fade-in">
          <g>
            {graph.edges.map((e) => {
              const a = positions.get(e.source)
              const b = positions.get(e.target)
              if (!a || !b) return null
              const on = lit !== null && lit.has(e.source) && lit.has(e.target)
              return (
                <line
                  key={`${e.source}|${e.target}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  strokeWidth={(on ? 1.8 : e.kind === 'link' ? 1.2 : 0.9) / view.k}
                  strokeDasharray={e.kind === 'mistake' ? `${4 / view.k} ${3 / view.k}` : undefined}
                  className={cn(
                    'transition-opacity duration-200',
                    e.kind === 'mistake' ? 'stroke-destructive/50' : e.kind === 'link' ? 'stroke-foreground/35' : 'stroke-border',
                    on && 'stroke-primary',
                    lit !== null && !on && 'opacity-15',
                  )}
                />
              )
            })}
          </g>
          {graph.nodes.map((n) => {
            const p = positions.get(n.key)
            if (!p) return null
            const r = radius(n)
            const color = colorOf(n.subjectId)
            const showLabel = n.kind !== 'mistake' || active === n.key
            return (
              <g
                key={n.key}
                data-node
                transform={`translate(${p.x} ${p.y})`}
                tabIndex={0}
                role="link"
                aria-label={`${KIND_LABEL[n.kind]}: ${n.label}${n.kind === 'ghost' ? ' — bấm để tạo' : ''}`}
                className={cn('graph-node cursor-pointer outline-none transition-opacity duration-200', dim(n.key) && 'opacity-20')}
                onPointerEnter={() => setActive(n.key)}
                onPointerLeave={() => setActive((cur) => (cur === n.key ? null : cur))}
                onFocus={() => setActive(n.key)}
                onBlur={() => setActive(null)}
                onClick={() => onOpen(n)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onOpen(n)
                  }
                }}
              >
                <title>{`${KIND_LABEL[n.kind]}: ${n.label}`}</title>
                <g transform={`scale(${1 / Math.sqrt(view.k)})`}>
                  <circle r={r + 6} className="fill-transparent" />
                  <g className="graph-dot">
                  {n.kind === 'mistake' ? (
                    <rect x={-4.5} y={-4.5} width={9} height={9} rx={1.5} transform="rotate(45)" className="fill-destructive" />
                  ) : n.kind === 'ghost' ? (
                    <circle r={r} strokeDasharray="2.5 2" className="fill-background stroke-muted-foreground" strokeWidth={1.2} />
                  ) : (
                    <circle
                      r={r}
                      className={n.kind === 'subject' ? 'stroke-background' : 'stroke-card'}
                      strokeWidth={n.kind === 'subject' ? 3 : 1.5}
                      style={{ fill: color ?? 'var(--muted-foreground)' }}
                    />
                  )}
                  </g>
                  {active === n.key && <circle r={r + 4} className="fill-none stroke-primary animate-fade-in" strokeWidth={1.5} />}
                  {showLabel && (
                    <text
                      y={r + 15}
                      textAnchor="middle"
                      className={cn(
                        'graph-label pointer-events-none fill-foreground',
                        n.kind === 'subject' ? 'text-[15px] font-semibold' : 'text-[13px]',
                        n.kind === 'ghost' && 'fill-muted-foreground italic',
                        n.kind === 'mistake' && 'fill-destructive',
                      )}
                    >
                      {short(n.label, n.kind === 'subject' ? 34 : 26)}
                    </text>
                  )}
                </g>
              </g>
            )
          })}
        </g>
      </svg>

      <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-md border border-border bg-card shadow-soft">
        <button type="button" className="press-icon p-1.5 hover:bg-secondary" title="Phóng to" aria-label="Phóng to" onClick={() => zoomAt(1.25, center)}>
          <Plus className="size-4" />
        </button>
        <button type="button" className="press-icon p-1.5 hover:bg-secondary" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={() => zoomAt(0.8, center)}>
          <Minus className="size-4" />
        </button>
        <button type="button" className="press-icon border-t border-border p-1.5 hover:bg-secondary" title="Về khung ban đầu" aria-label="Về khung ban đầu" onClick={() => setView(IDENTITY)}>
          <Maximize2 className="size-4" />
        </button>
      </div>
    </div>
  )
}
