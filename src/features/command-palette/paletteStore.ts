/**
 * Trạng thái mở/đóng của bảng lệnh Ctrl + K, tách ra store để nơi khác (Recruiter Tour)
 * mở được bảng lệnh kèm sẵn từ khóa, và biết người dùng vừa gõ gì.
 */
import { create } from 'zustand'

interface PaletteStore {
  open: boolean
  /** Từ khóa điền sẵn khi mở (vd. tour điền "mang may tinh"). */
  seedQuery: string
  /** Từ khóa gần nhất người dùng gõ — chỉ để các tính năng khác lắng nghe. */
  lastQuery: string
  toggle: () => void
  openWith: (query: string) => void
  close: () => void
  reportQuery: (query: string) => void
}

export const usePaletteStore = create<PaletteStore>((set, get) => ({
  open: false,
  seedQuery: '',
  lastQuery: '',
  toggle: () => set({ open: !get().open, seedQuery: '' }),
  openWith: (query) => set({ open: true, seedQuery: query }),
  close: () => set({ open: false, seedQuery: '' }),
  reportQuery: (query) => {
    if (query !== get().lastQuery) set({ lastQuery: query })
  },
}))
