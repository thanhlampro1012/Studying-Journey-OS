/** Bảng dữ liệu cho CSV / Excel: tiêu đề cột dính, số hàng; hiện dần từng phần để bảng lớn không làm nặng DOM. */
import { useState } from 'react'
import { columnLabel } from '../lib/columns'

const PAGE = 300

export function DataTable({ rows, header = false, letters = false, label }: { rows: string[][]; header?: boolean; letters?: boolean; label: string }) {
  const [shown, setShown] = useState(PAGE)
  const width = Math.max(0, ...rows.map((r) => r.length))
  const head = header ? rows[0] : undefined
  const body = (header ? rows.slice(1) : rows).slice(0, shown)
  const total = header ? rows.length - 1 : rows.length
  if (rows.length === 0) return <p className="p-4 text-sm text-muted-foreground">Không có dữ liệu.</p>

  return (
    <div className="h-full overflow-auto">
      <table className="min-w-full border-collapse text-xs" aria-label={label}>
        {(head || letters) && (
          <thead className="sticky top-0 z-10 bg-secondary">
            <tr>
              <th className="sticky left-0 z-20 border border-border bg-secondary px-2 py-1 text-muted-foreground" />
              {Array.from({ length: width }, (_, i) => (
                <th key={i} scope="col" className="border border-border px-2 py-1 text-left font-semibold whitespace-nowrap">
                  {head ? head[i] : columnLabel(i)}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {body.map((r, ri) => (
            <tr key={ri} className="odd:bg-card even:bg-secondary/30">
              <th scope="row" className="sticky left-0 border border-border bg-secondary px-2 py-1 text-right font-mono font-normal text-muted-foreground">
                {ri + 1 + (header ? 1 : 0)}
              </th>
              {Array.from({ length: width }, (_, ci) => (
                <td key={ci} className="max-w-80 border border-border px-2 py-1 align-top whitespace-pre-wrap">
                  {r[ci] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {total > shown && (
        <div className="p-3 text-center">
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="rounded-md border border-border px-3 py-1 text-xs hover:bg-secondary">
            Hiện thêm ({total - shown} hàng nữa)
          </button>
        </div>
      )}
    </div>
  )
}
