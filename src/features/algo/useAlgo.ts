/** Hook TanStack Query cho Algo Tracker + đồng bộ Codeforces (qua Repository -> Guest & Cloud). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useRepository } from '@/app/RepositoryProvider'
import { useAuth } from '@/app/session/AuthProvider'
import {
  CodeforcesError,
  CodeforcesHandleSchema,
  normalizeSubmissions,
  parseSyncState,
  syncCooldownMs,
  type CodeforcesSyncState,
} from '@/lib/algo/codeforces'
import { peekSupabase } from '@/lib/supabaseClient'
import type { AlgoProblem, AlgoProblemPatch, NewAlgoProblem } from '@/types/domain'
import { algoToCard } from './lib/algoStats'
import { loadSubmissions } from './lib/codeforcesClient'

export function useAlgoProblems() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'algo'], queryFn: () => repo.algoProblems.list() })
}

export function useAlgoActions() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const key = [repo.mode, 'algo']
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })

  return {
    create: useMutation({ mutationFn: (input: NewAlgoProblem) => repo.algoProblems.create(input), onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: AlgoProblemPatch }) => repo.algoProblems.update(id, patch),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => repo.algoProblems.remove(id), onSuccess: refresh }),
    /** "Lên lịch giải lại": tạo thẻ SM-2 đến hạn ngay. */
    toCard: useMutation({
      mutationFn: (p: AlgoProblem) => repo.cards.create(algoToCard(p)),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: [repo.mode, 'cards'] }),
    }),
  }
}

function readState(key: string): CodeforcesSyncState {
  try {
    return parseSyncState(localStorage.getItem(key))
  } catch {
    return parseSyncState(null) // localStorage bị chặn (chế độ riêng tư...)
  }
}

export interface SyncOutcome {
  added: number
  updated: number
  cached: boolean
  stale: boolean
}

/** Đồng bộ Codeforces: validate handle -> throttle 30' -> tải -> chuẩn hóa -> upsertMany. */
export function useCodeforcesSync() {
  const repo = useRepository()
  const { userId } = useAuth()
  const key = `studyos:codeforces-sync:${repo.mode === 'cloud' ? `cloud:${userId}` : repo.mode}`
  const queryClient = useQueryClient()
  const [state, setState] = useState<CodeforcesSyncState>(() => readState(key))

  const save = useCallback(
    (next: CodeforcesSyncState) => {
      setState(next)
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        /* không lưu được mốc throttle thì vẫn dùng state trong phiên */
      }
    },
    [key],
  )

  const mutation = useMutation({
    mutationFn: async (rawHandle: string): Promise<SyncOutcome> => {
      const parsed = CodeforcesHandleSchema.safeParse(rawHandle)
      if (!parsed.success) throw new CodeforcesError(parsed.error.issues[0]?.message ?? 'Handle không hợp lệ')
      const handle = parsed.data
      const wait = syncCooldownMs(readState(key), handle, new Date())
      if (wait > 0) throw new CodeforcesError(`Vừa đồng bộ xong — thử lại sau ${Math.ceil(wait / 60_000)} phút để tránh bị Codeforces chặn`)

      const batch = await loadSubmissions(repo.mode, handle, repo.mode === 'cloud' ? peekSupabase() : null)
      const checkpoint = batch.syncedAt ? { handle, syncedAt: batch.syncedAt, submissions: batch.submissions.length } : undefined
      const result = batch.cached
        ? { added: 0, updated: 0 }
        : await repo.algoProblems.upsertMany(normalizeSubmissions(batch.submissions), checkpoint)
      // Đọc cache trên thiết bị khác không được kéo dài thời gian chờ thêm 30 phút.
      save({ handle, lastSyncedAt: batch.syncedAt ?? new Date().toISOString(), ...result })
      return { ...result, cached: batch.cached, stale: batch.stale }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [repo.mode, 'algo'] }),
  })

  return { state, sync: mutation }
}
