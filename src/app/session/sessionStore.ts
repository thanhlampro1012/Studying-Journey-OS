/**
 * Chế độ dữ liệu người dùng đã chọn (Guest / Cloud) — client UI state nên dùng Zustand.
 * Lưu vào localStorage để lần sau mở app từ Taskbar là vào thẳng, không hỏi lại.
 * Giá trị đọc từ localStorage có thể bị sửa tay/hỏng -> validate bằng Zod, sai thì coi như chưa chọn.
 */
import { create } from 'zustand'
import { z } from 'zod'
import type { DataMode } from '@/repositories'

const STORAGE_KEY = 'studyos.dataMode'
const DataModeSchema = z.enum(['guest', 'personal', 'cloud'])

function readStoredMode(): DataMode | null {
  try {
    const parsed = DataModeSchema.safeParse(globalThis.localStorage?.getItem(STORAGE_KEY))
    return parsed.success ? parsed.data : null
  } catch {
    return null // localStorage có thể bị chặn (chế độ riêng tư, iframe sandbox)
  }
}

function writeStoredMode(mode: DataMode | null): void {
  try {
    if (mode) globalThis.localStorage?.setItem(STORAGE_KEY, mode)
    else globalThis.localStorage?.removeItem(STORAGE_KEY)
  } catch {
    /* bỏ qua: chỉ mất tính năng "nhớ lựa chọn" */
  }
}

interface SessionState {
  /** null = chưa chọn chế độ -> hiển thị màn hình chào. */
  mode: DataMode | null
  setMode: (mode: DataMode | null) => void
  /** Tên vừa viết trên nhãn ở màn hình chào, chờ sổ mở xong thì ghi vào hồ sơ. */
  pendingOwner: string | null
  openPersonal: (owner: string) => void
  clearPendingOwner: () => void
}

export const useSessionStore = create<SessionState>((set) => ({
  mode: readStoredMode(),
  setMode: (mode) => {
    writeStoredMode(mode)
    set({ mode })
  },
  pendingOwner: null,
  openPersonal: (owner) => {
    writeStoredMode('personal')
    set({ mode: 'personal', pendingOwner: owner.trim() || null })
  },
  clearPendingOwner: () => set({ pendingOwner: null }),
}))
