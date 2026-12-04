/**
 * Command Palette (Ctrl + K): điều hướng + điều khiển Focus Dock hoàn toàn bằng bàn phím.
 * Tìm kiếm tiếng Việt không dấu bằng `rankItems` (src/lib/search.ts); nội dung qua `repo.search` (useContentCommands).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { rankItems } from '@/lib/search'
import { usePaletteStore } from './paletteStore'
import { useCommands, type CommandItem } from './useCommands'
import { useContentCommands } from './useContentCommands'

const MAX_RESULTS = 40
const LONG_HINT = 36

export function CommandPalette() {
  const open = usePaletteStore((s) => s.open)
  const seedQuery = usePaletteStore((s) => s.seedQuery)
  const close = usePaletteStore((s) => s.close)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault() // chặn Ctrl+K mặc định của trình duyệt (focus thanh tìm kiếm)
        usePaletteStore.getState().toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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
    <div className="fixed inset-0 z-50 scrim p-4 pt-[12vh] " onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="mx-auto w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card shadow-soft"
      >
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setCursor(0)
            }}
            placeholder='Gõ lệnh hoặc tìm (vd: "mang may tinh", "pomodoro 50p", "zen")'
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[safeCursor] ? `cmd-${results[safeCursor].id}` : undefined}
          />
          <kbd className="rounded border border-border px-1.5 text-[10px] text-muted-foreground">Esc</kbd>
        </div>

        <ul id="palette-results" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">Không tìm thấy lệnh phù hợp.</li>
          )}
          {results.map((item, i) => {
            const Icon = item.icon
            const showGroup = i === 0 || results[i - 1]?.group !== item.group
            return (
              <li key={item.id} role="presentation">
                {showGroup && !query && (
                  <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {item.group}
                  </p>
                )}
                <div
                  id={`cmd-${item.id}`}
                  role="option"
                  aria-selected={i === safeCursor}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => runItem(item)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm',
                    i === safeCursor ? 'bg-secondary text-foreground' : 'text-muted-foreground',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-foreground">{item.label}</span>
                    {/* Đoạn trích nội dung (ghi chú) dài -> xuống dòng thay vì chen bên phải */}
                    {item.hint && item.hint.length > LONG_HINT && <span className="block truncate text-xs">{item.hint}</span>}
                  </span>
                  {item.hint && item.hint.length <= LONG_HINT && <span className="shrink-0 text-xs">{item.hint}</span>}
                  {query && <span className="text-[10px] uppercase opacity-60">{item.group}</span>}
                </div>
              </li>
            )
          })}
        </ul>
        <p className="flex gap-4 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ chọn</span>
          <span>Enter chạy</span>
          <span>Ctrl+K đóng/mở</span>
        </p>
      </div>
    </div>
  )
}
