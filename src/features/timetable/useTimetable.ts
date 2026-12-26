/** Hook TanStack Query cho Thời khóa biểu tuần (qua Repository -> Guest / Personal / Cloud). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import type { TimetableSlot } from '@/types/domain'

export function useTimetable() {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'timetable'],
    queryFn: () => repo.timetable.list(),
  })
}

export function useTimetableActions() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const key = [repo.mode, 'timetable']
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })

  return {
    save: useMutation({
      mutationFn: ({ slot, isNew }: { slot: TimetableSlot; isNew: boolean }) => repo.timetable.save(slot, isNew),
      onSuccess: refresh,
    }),
    saveMany: useMutation({
      mutationFn: (slots: TimetableSlot[]) => repo.timetable.saveMany(slots),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => repo.timetable.remove(id),
      onSuccess: refresh,
    }),
  }
}
