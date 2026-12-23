/** Đầu việc có hạn nộp, đọc và ghi qua Repository. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import type { StudyTask } from '@/types/domain'

export function useTaskList() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'tasks'], queryFn: () => repo.tasks.list() })
}

export function useTaskActions() {
  const repo = useRepository()
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: [repo.mode, 'tasks'] })
  const save = useMutation({ mutationFn: ({ task, isNew }: { task: StudyTask; isNew: boolean }) => repo.tasks.save(task, isNew), onSuccess: refresh })
  const remove = useMutation({ mutationFn: (id: string) => repo.tasks.remove(id), onSuccess: refresh })
  return { save, remove }
}
