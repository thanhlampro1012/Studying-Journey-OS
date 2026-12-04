/**
 * Trạng thái đồng bộ cho UI (chỉ Cloud Mode). Zustand: chỉ ô trạng thái nhỏ trên thanh bên re-render.
 */
import { create } from 'zustand'
import type { SyncSnapshot } from './syncEngine'

export interface ConflictNotice {
  id: string
  title: string
}

interface SyncStatusState {
  enabled: boolean
  snapshot: SyncSnapshot
  conflicts: ConflictNotice[]
  retry: () => void
  discard: () => void
  setSnapshot: (s: SyncSnapshot) => void
  addConflict: (c: ConflictNotice) => void
  dismissConflict: (id: string) => void
  attach: (actions: { retry: () => void; discard: () => void }) => void
  detach: () => void
}

const IDLE: SyncSnapshot = { pending: 0, failed: 0, state: 'idle', lastError: null, lastSyncedAt: null }
const noop = () => {}

export const useSyncStatusStore = create<SyncStatusState>()((set) => ({
  enabled: false,
  snapshot: IDLE,
  conflicts: [],
  retry: noop,
  discard: noop,
  setSnapshot: (snapshot) => set({ snapshot }),
  addConflict: (c) => set((s) => ({ conflicts: [...s.conflicts.filter((x) => x.id !== c.id), c].slice(-5) })),
  dismissConflict: (id) => set((s) => ({ conflicts: s.conflicts.filter((x) => x.id !== id) })),
  attach: ({ retry, discard }) => set({ enabled: true, retry, discard }),
  detach: () => set({ enabled: false, snapshot: IDLE, conflicts: [], retry: noop, discard: noop }),
}))
