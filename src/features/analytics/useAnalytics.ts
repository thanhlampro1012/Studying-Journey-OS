/**
 * Dữ liệu cho trang Thống kê. Dùng chung queryKey với các trang khác ([mode, 'cards'], [mode, 'exams'], [mode, 'focusSessions'], ...)
 * để khi ôn thẻ / nộp bài xong, thống kê tự làm mới qua invalidateQueries sẵn có.
 */
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useRepository } from '@/app/RepositoryProvider'
import { useSubjects } from '@/features/subjects/useSubjects'
import { computeReadiness, type Readiness } from '@/lib/readiness'
import type { FocusSession, Subject } from '@/types/domain'
import { dayKey, mergeDailyMinutes, minutesByDay } from './lib/studyStats'
import { fetchRemoteDailyMinutes } from './remoteDailyMinutes'

/** 53 tuần + vài ngày đệm cho lưới heatmap. */
const HISTORY_DAYS = 380

export function useFocusHistory(enabled = true, since?: string) {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'focusSessions', 'history', since ?? HISTORY_DAYS],
    queryFn: () => repo.focusSessions.listSince(since ?? new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString()),
    enabled,
  })
}

/** Số ngày gần đây luôn tính từ phiên tải về: đủ cho "tuần này + tuần trước" và phiên còn trong hàng đợi offline. */
const RECENT_DAYS = 14

export interface StudyMinutes {
  /** Phút học theo ngày (khóa `dayKey`), đủ 380 ngày cho heatmap + chuỗi ngày. */
  byDay: Map<string, number> | undefined
  /** Phiên chi tiết: đủ cho tổng kết tuần / ảnh tổng kết (ít nhất RECENT_DAYS ngày gần nhất). */
  sessions: FocusSession[] | undefined
  isPending: boolean
  error: Error | null
}

/**
 * Cloud Mode: lịch sử cũ lấy từ RPC (database/006, ~380 dòng), chỉ tải phiên chi tiết của 14 ngày gần nhất.
 * Guest Mode, hoặc RPC chưa có / lỗi: tải đủ 380 ngày phiên và tính ở client như trước.
 */
export function useStudyMinutes(): StudyMinutes {
  const repo = useRepository()
  const cloud = repo.mode === 'cloud'
  const since = useMemo(() => new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString(), [])
  const cutoff = useMemo(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - RECENT_DAYS)
  }, [])

  const remote = useQuery({
    queryKey: [repo.mode, 'focusSessions', 'dailyMinutes'],
    queryFn: () => fetchRemoteDailyMinutes(since),
    enabled: cloud,
    retry: false,
  })
  const useFull = !cloud || (remote.isFetched && remote.data == null)
  const full = useFocusHistory(useFull)
  const recent = useQuery({
    queryKey: [repo.mode, 'focusSessions', 'recentDays'],
    queryFn: () => repo.focusSessions.listSince(cutoff.toISOString()),
    enabled: cloud && !useFull,
  })

  const byDay = useMemo(() => {
    if (useFull) return full.data ? minutesByDay(full.data) : undefined
    if (!remote.data || !recent.data) return undefined
    return mergeDailyMinutes(remote.data, minutesByDay(recent.data), dayKey(cutoff))
  }, [useFull, full.data, remote.data, recent.data, cutoff])

  const sessions = useFull ? full.data : recent.data
  const error = (useFull ? full.error : recent.error) ?? null
  return { byDay, sessions, isPending: byDay === undefined && !error, error }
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
      .sort((a, b) => (a.readiness.score ?? 101) - (b.readiness.score ?? 101))
  }, [subjects.data, attempts.data, cards.data])
  return { data, isPending: subjects.isPending || attempts.isPending || cards.isPending }
}
