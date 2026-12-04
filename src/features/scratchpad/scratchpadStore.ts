/**
 * Store bảng nháp (Zustand): mở/đóng, công cụ, màu, nét vẽ + lịch sử hoàn tác.
 * Nét vẽ được lưu localStorage (trễ 400ms sau thao tác cuối) để mở lại vẫn còn.
 */
import { create } from 'zustand'
import { MAX_STROKES, SCRATCHPAD_STORAGE_KEY, parseSketch, serializeSketch, type Ink, type Stroke, type Tool } from './lib/sketch'

const MAX_UNDO = 50

function load(): Stroke[] {
  try {
    return parseSketch(localStorage.getItem(SCRATCHPAD_STORAGE_KEY))
  } catch {
    return []
  }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
function scheduleSave(strokes: Stroke[]) {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(SCRATCHPAD_STORAGE_KEY, serializeSketch(strokes))
    } catch {
      /* đầy bộ nhớ / bị chặn: vẫn dùng được trong phiên */
    }
  }, 400)
}

interface ScratchpadStore {
  open: boolean
  tool: Tool
  ink: Ink
  strokes: Stroke[]
  past: Stroke[][]
  future: Stroke[][]
  toggle: () => void
  close: () => void
  setTool: (t: Tool) => void
  setInk: (i: Ink) => void
  /** Thay toàn bộ nét (sau khi vẽ xong 1 nét / tẩy) và ghi một bước hoàn tác. */
  commit: (next: Stroke[]) => void
  undo: () => void
  redo: () => void
  clear: () => void
}

export const useScratchpadStore = create<ScratchpadStore>((set, get) => {
  const apply = (strokes: Stroke[], past: Stroke[][], future: Stroke[][]) => {
    set({ strokes, past, future })
    scheduleSave(strokes)
  }
  return {
    open: false,
    tool: 'pen',
    ink: 'ink',
    strokes: load(),
    past: [],
    future: [],
    toggle: () => set({ open: !get().open }),
    close: () => set({ open: false }),
    setTool: (tool) => set({ tool }),
    setInk: (ink) => set({ ink, tool: get().tool === 'eraser' ? 'pen' : get().tool }),
    commit: (next) => {
      const { strokes, past } = get()
      if (next === strokes) return
      apply(next.slice(-MAX_STROKES), [...past, strokes].slice(-MAX_UNDO), [])
    },
    undo: () => {
      const { strokes, past, future } = get()
      const prev = past[past.length - 1]
      if (!prev) return
      apply(prev, past.slice(0, -1), [strokes, ...future])
    },
    redo: () => {
      const { strokes, past, future } = get()
      const next = future[0]
      if (!next) return
      apply(next, [...past, strokes], future.slice(1))
    },
    clear: () => {
      if (get().strokes.length) get().commit([])
    },
  }
})
