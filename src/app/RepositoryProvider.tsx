/**
 * Cấp `IRepository` cho cây component theo chế độ hiện tại.
 * Hook dữ liệu (TanStack Query) lấy repo qua `useRepository()` và đưa `repo.mode` vào queryKey,
 * nên cache của Guest Mode và Cloud Mode không bao giờ lẫn vào nhau khi chuyển chế độ.
 *
 * Cloud Mode: khởi động Sync Engine khi mount, dừng khi unmount (đăng xuất / đổi chế độ).
 * Khi hàng đợi gửi xong một đợt -> làm mới đúng các query bị ảnh hưởng (lấy `updated_at` mới từ server).
 */
import { createContext, use, useEffect, useMemo, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createRepository, loadCloudRepository, type DataMode, type IRepository } from '@/repositories'
import type { SyncEntity } from '@/sync/lib/mutation'
import { useSyncStatusStore } from '@/sync/syncStatusStore'

const RepositoryContext = createContext<IRepository | null>(null)

const QUERY_ROOT: Record<SyncEntity, string> = {
  notes: 'notes',
  focus_sessions: 'focusSessions',
  sm2_cards: 'cards',
  mistake_vault: 'mistakes',
  subjects: 'subjects',
  study_tasks: 'tasks',
  exam_attempts: 'exams',
  exam_banks: 'exams',
  algo_problems: 'algo',
  timetable_slots: 'timetable',
}

export function RepositoryProvider({ mode, userId, children }: { mode: DataMode; userId: string | null; children: ReactNode }) {
  const queryClient = useQueryClient()
  // Cloud Mode: chờ chunk Supabase + Sync Engine (Suspense ở ModeGate). `use()` được gọi có điều kiện.
  const cloud = mode === 'cloud' ? use(loadCloudRepository()) : null

  const bundle = useMemo(() => {
    const touched = new Set<SyncEntity>() // loại dữ liệu vừa được gửi lên, chờ làm mới query
    return createRepository(mode, userId, {
      onApplied: (m, r) => {
        touched.add(m.entity)
        if (r.kind === 'conflict-copy') useSyncStatusStore.getState().addConflict({ id: r.copyId, title: r.title })
      },
      onSnapshot: (s) => {
        useSyncStatusStore.getState().setSnapshot(s)
        if (s.state === 'syncing' || touched.size === 0) return
        for (const entity of touched) void queryClient.invalidateQueries({ queryKey: ['cloud', QUERY_ROOT[entity]] })
        touched.clear()
      },
    }, cloud)
  }, [mode, userId, queryClient, cloud])

  useEffect(() => {
    const engine = bundle.sync?.engine
    if (!engine) return
    const status = useSyncStatusStore.getState()
    status.attach({ retry: () => void engine.retryFailed(), discard: () => void engine.discardFailed() })
    const stop = engine.start()
    return () => {
      stop()
      status.detach()
    }
  }, [bundle])

  return <RepositoryContext value={bundle.repository}>{children}</RepositoryContext>
}

export function useRepository(): IRepository {
  const repo = use(RepositoryContext)
  if (!repo) throw new Error('useRepository phải được dùng bên trong <RepositoryProvider>')
  return repo
}
