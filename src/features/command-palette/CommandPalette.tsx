/**
 * Tìm nhanh (Ctrl K): mở trang, tìm ghi chú, điều khiển cây thước hoàn toàn bằng bàn phím.
 * Tìm kiếm tiếng Việt không dấu bằng `rankItems` (src/lib/search.ts); nội dung qua `repo.search` (useContentCommands).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { rankItems } from '@/lib/search'
import { usePaletteStore } from './paletteStore'
import { useCommands, type CommandItem } from './useCommands'
import { useContentCommands } from './useContentCommands'

const MAX_RESULTS = 40
const LONG_HINT = 44

export function CommandPalette() {
  const open = usePaletteStore((s) => s.open)
  const seedQuery = usePaletteStore((s) => s.seedQuery)
  const close = usePaletteStore((s) => s.close)
  // Phím Ctrl + K nằm ở app/useGlobalHotkeys (chunk chính) vì component này được lazy-load

  // key = seedQuery: mở lại với từ khóa khác -> dialog mới với ô tìm kiếm điền sẵn
  return open ? <PaletteDialog key={seedQuery} initialQuery={seedQuery} onClose={close} /> : null
}

function PaletteDialog({ initialQuery, onClose }: { initialQuery: string; onClose: () => void }) {
  const [query, setQuery] = useState(initialQuery)
  const reportQuery = usePaletteStore((s) => s.reportQuery)
  useEffect(() => reportQuery(query), [query, reportQuery])
  const [cursor, setCursor] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const baseCommands = useCommands(query)
  const contentCommands = useContentCommands(query)
  const commands = useMemo(() => [...baseCommands, ...contentCommands], [baseCommands, contentCommands])

  // Lệnh + tài liệu: lọc/xếp hạng không dấu tại chỗ. Ghi chú/lỗi sai/thẻ: đã xếp hạng sẵn, nối phía sau.
  const results = useMemo(() => {
    const ranked = commands.filter((c) => c.ranked)
    const local = rankItems(commands.filter((c) => !c.ranked), query, (c) => [c.label, ...(c.keywords ?? [])])
    return [...local, ...ranked].slice(0, MAX_RESULTS)
  }, [commands, query])
  const safeCursor = Math.min(cursor, Math.max(0, results.length - 1))

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [safeCursor])

  const runItem = (item: CommandItem | undefined) => {
    if (!item) return
    onClose()
    item.run()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((safeCursor + 1) % Math.max(1, results.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((safeCursor - 1 + results.length) % Math.max(1, results.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runItem(results[safeCursor])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 scrim p-4 pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tìm nhanh"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="animate-enter mx-auto w-full max-w-xl overflow-hidden rounded-md border border-border bg-card shadow-soft"
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setCursor(0)
          }}
          placeholder="Tìm ghi chú, mở trang, hoặc gõ: học 50p"
          className="h-14 w-full border-b-2 border-margin-line bg-transparent px-5 text-lg outline-none"
          role="combobox"
          aria-label="Tìm nhanh"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={results[safeCursor] ? `cmd-${results[safeCursor].id}` : undefined}
        />
        <ul id="palette-results" ref={listRef} role="listbox" aria-label="Kết quả" className="max-h-[55vh] overflow-y-auto pb-2">
          {results.length === 0 && <li className="px-5 py-6 text-sm text-muted-foreground">Không thấy gì khớp với “{query}”. Thử gõ ngắn hơn, không cần dấu.</li>}
          {results.map((item, i) => {
            const showGroup = i === 0 || results[i - 1]?.group !== item.group
            const longHint = !!item.hint && item.hint.length > LONG_HINT
            return (
              <li key={item.id} role="presentation">
                {showGroup && <p className="px-5 pb-0.5 pt-3 text-xs font-semibold text-muted-foreground">{item.group}</p>}
                <div
                  id={`cmd-${item.id}`}
                  role="option"
                  aria-selected={i === safeCursor}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => runItem(item)}
                  className={cn('flex min-h-10 cursor-pointer items-baseline gap-4 border-l-4 px-4 py-1.5', i === safeCursor ? 'border-destructive bg-secondary' : 'border-transparent')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{item.label}</span>
                    {/* Đoạn trích nội dung (ghi chú) dài thì xuống dòng thay vì chen bên phải */}
                    {longHint && <span className="block truncate text-sm text-muted-foreground">{item.hint}</span>}
                  </span>
                  {item.hint && !longHint && <span className="shrink-0 text-sm text-muted-foreground">{item.hint}</span>}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
