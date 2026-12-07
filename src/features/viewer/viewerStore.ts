/**
 * Panel xem file bên phải (kiểu thanh artifact) — Zustand, sống ngoài Router nên chuyển trang vẫn giữ file đang xem.
 * Chỉ bề rộng panel được lưu (localStorage, validate Zod khi đọc lại).
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { z } from 'zod'

export const MIN_WIDTH = 320
export const DEFAULT_WIDTH = 560

interface ViewerState {
  open: boolean
  /** Tài liệu trong kho trên máy đang xem; null = màn hình chọn file. */
  docId: string | null
  width: number
  maximized: boolean
  show: (docId?: string | null) => void
  hide: () => void
  toggle: () => void
  setWidth: (px: number) => void
  toggleMaximized: () => void
}

/** Kẹp bề rộng: không nhỏ hơn MIN_WIDTH, không lấn quá 75% cửa sổ (chừa chỗ cho trang). */
export function clampWidth(px: number, viewport: number): number {
  return Math.round(Math.min(Math.max(px, MIN_WIDTH), Math.max(MIN_WIDTH, viewport * 0.75)))
}

const Persisted = z.object({ width: z.number().min(MIN_WIDTH).max(4000) })

export const useViewerStore = create<ViewerState>()(
  persist(
    (set, get) => ({
      open: false,
      docId: null,
      width: DEFAULT_WIDTH,
      maximized: false,
      show: (docId = null) => set({ open: true, docId }),
      hide: () => set({ open: false, maximized: false }),
      toggle: () => (get().open ? get().hide() : set({ open: true })),
      setWidth: (px) => set({ width: px }),
      toggleMaximized: () => set({ maximized: !get().maximized }),
    }),
    {
      name: 'studyos.viewerPanel',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ width: s.width }),
      merge: (persisted, current) => {
        const p = Persisted.safeParse(persisted)
        return p.success ? { ...current, width: p.data.width } : current
      },
    },
  ),
)
