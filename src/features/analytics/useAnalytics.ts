/**
 * Dữ liệu cho trang Thống kê. Dùng chung queryKey với các trang khác ([mode, 'cards'], [mode, 'exams'], [mode, 'focusSessions'], ...)
 * để khi ôn thẻ / nộp bài xong, thống kê tự làm mới qua invalidateQueries sẵn có.
 */
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useRepository } from '@/app/RepositoryProvider'
import { useSubjects } from '@/features/subjects/useSubjects'
import { computeReadiness, type Readiness } from '@/lib/readiness'
import type { Subject } from '@/types/domain'

/** 53 tuần + vài ngày đệm cho lưới heatmap. */
const HISTORY_DAYS = 380

export function useFocusHistory() {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'focusSessions', 'history'],
    queryFn: () => repo.focusSessions.listSince(new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString()),
  })
}

export function useAllAttempts() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'exams', 'attempts', 'all'], queryFn: () => repo.exams.listAttempts() })
}

export function useAllCards() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'cards', 'all'], queryFn: () => repo.cards.list() })
}

export function useAllMistakes() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'mistakes'], queryFn: () => repo.mistakes.list() })
}

export function useAllProblems() {
  const repo = useRepository()
  return useQuery({ queryKey: [repo.mode, 'algo'], queryFn: () => repo.algoProblems.list() })
}

export interface SubjectReadiness {
  subject: Subject
  readiness: Readiness
}

/** Readiness của mọi môn đang học, môn kém sẵn sàng nhất trước. */
export function useReadiness(): { data: SubjectReadiness[] | undefined; isPending: boolean } {
  const subjects = useSubjects()
  const attempts = useAllAttempts()
  const cards = useAllCards()
  const data = useMemo(() => {
    if (!subjects.data || !attempts.data || !cards.data) return undefined
    const now = new Date()
    return subjects.data
      .filter((s) => !s.isArchived)
      .map((subject) => ({
        subject,
        readiness: computeReadiness(
          subject,
          attempts.data.filter((a) => a.subjectId === subject.id),
          cards.data.filter((c) => c.subjectId === subject.id),
          now,
        ),
      }))
      .sort((a, b) => a.readiness.score - b.readiness.score)
  }, [subjects.data, attempts.data, cards.data])
  return { data, isPending: subjects.isPending || attempts.isPending || cards.isPending }
}
