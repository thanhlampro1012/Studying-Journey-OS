/**
 * Server state của môn học qua TanStack Query. queryKey luôn bắt đầu bằng `repo.mode`
 * để cache Guest và Cloud tách biệt hoàn toàn.
 *
 * Optimistic update: sửa cache ngay khi bấm (UI phản hồi 0ms), lưu bản cũ để rollback nếu
 * server lỗi, và luôn refetch khi xong để cache khớp nguồn thật.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import { compareByExamDate } from '@/repositories/IRepository'
import type { NewSubject, Subject, SubjectPatch } from '@/types/domain'

export function useSubjects() {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'subjects'],
    queryFn: () => repo.subjects.list(),
  })
}

/** Môn đã cất vào tủ. Khóa nằm dưới 'subjects' nên mỗi lần sửa môn là tự tải lại. */
export function useArchivedSubjects() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'subjects', 'archived'], queryFn: () => repo.subjects.archived() })
}

export function useProfile() {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'profile'],
    queryFn: () => repo.profile.get(),
  })
}

/** Ghi tên lên nhãn vở. */
export function useRenameOwner() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => repo.profile.rename(name),
    onSuccess: (profile) => queryClient.setQueryData([repo.mode, 'profile'], profile),
  })
}

export function useCreateSubject() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const key = [repo.mode, 'subjects']
  return useMutation({
    mutationFn: (input: NewSubject) => repo.subjects.create(input),
    onSuccess: (created) =>
      queryClient.setQueryData<Subject[]>(key, (list) => [...(list ?? []), created].sort(compareByExamDate)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useUpdateSubject() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const key = [repo.mode, 'subjects']
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: SubjectPatch }) => repo.subjects.update(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: key }) // tránh refetch cũ ghi đè bản lạc quan
      const previous = queryClient.getQueryData<Subject[]>(key)
      queryClient.setQueryData<Subject[]>(key, (list) =>
        (list ?? [])
          .map((s) => (s.id === id ? { ...s, ...patch } : s))
          .filter((s) => !s.isArchived)
          .sort(compareByExamDate),
      )
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}
