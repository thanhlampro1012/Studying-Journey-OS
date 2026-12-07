/** Hook TanStack Query cho Thi thử (qua Repository -> Guest & Cloud). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import type { NewExamAttempt, NewExamBank } from '@/types/exam'
import { attemptToMistakes } from './lib/examLinks'

export function useBanks() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'exams', 'banks'], queryFn: () => repo.exams.listBanks() })
}

export function useBank(id: string | undefined) {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'exams', 'bank', id],
    queryFn: () => (id ? repo.exams.getBank(id) : null),
    enabled: !!id,
    staleTime: Number.POSITIVE_INFINITY, // đề không đổi trong lúc thi
  })
}

export function useAttempts(filter?: { bankId?: string; limit?: number }) {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'exams', 'attempts', filter ?? {}], queryFn: () => repo.exams.listAttempts(filter) })
}

export function useAttempt(id: string | undefined) {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'exams', 'attempt', id],
    queryFn: () => (id ? repo.exams.getAttempt(id) : null),
    enabled: !!id,
  })
}

export function useExamActions() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [repo.mode, 'exams'] })
  return {
    updateBank: useMutation({ mutationFn: ({ id, input }: { id: string; input: NewExamBank }) => repo.exams.updateBank(id, input), onSuccess: refresh }),
    createBank: useMutation({ mutationFn: (input: NewExamBank) => repo.exams.createBank(input), onSuccess: refresh }),
    removeBank: useMutation({ mutationFn: (id: string) => repo.exams.removeBank(id), onSuccess: refresh }),
    /**
     * Lưu lượt thi rồi tự đưa câu sai vào Kho lỗi sai. Lượt thi lưu TRƯỚC (đó là dữ liệu quan trọng
     * nhất). ID giữ cùng bản nháp để thử lại khi lưu lỗi sai dở dang.
     */
    submitAttempt: useMutation({
      mutationFn: async ({ attemptId, mistakeIds, ...input }: NewExamAttempt & { attemptId: string; mistakeIds: Record<string, string> }) => {
        const attempt = await repo.exams.saveAttempt(input, attemptId)
        const mistakes = attemptToMistakes({
          attemptId: attempt.id,
          subjectId: attempt.subjectId,
          questions: attempt.snapshot.questions,
          results: attempt.snapshot.results,
        })
        await Promise.all(mistakes.map(({ questionId, ...mistake }) => repo.mistakes.create(mistake, mistakeIds[questionId])))
        return { attempt, mistakesAdded: mistakes.length }
      },
      onSuccess: () => {
        void refresh()
        void queryClient.invalidateQueries({ queryKey: [repo.mode, 'mistakes'] })
      },
    }),
  }
}
