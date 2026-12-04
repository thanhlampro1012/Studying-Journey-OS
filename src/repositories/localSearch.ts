/**
 * SearchRepository chạy trên dữ liệu đọc qua chính các repository khác (không truy vấn riêng):
 * Guest Mode dùng trực tiếp; Cloud Mode dùng làm phương án dự phòng khi mất mạng.
 */
import { searchCorpus } from '@/lib/workspaceSearch'
import { SEARCH_MAX_RESULTS } from '@/types/search'
import type { IRepository, SearchRepository } from './IRepository'

type Sources = Pick<IRepository, 'notes' | 'mistakes' | 'cards' | 'subjects'>

/** Một nguồn hỏng (vd: môn học không có bản đệm khi offline) chỉ làm thiếu nhóm đó, không làm hỏng cả lượt tìm. */
const orEmpty = <T>(p: Promise<T[]>): Promise<T[]> => p.catch(() => [])

export function createLocalSearch(sources: Sources): SearchRepository {
  return {
    query: async (text, limit = SEARCH_MAX_RESULTS) => {
      const [notes, mistakes, cards, subjects] = await Promise.all([
        orEmpty(sources.notes.list()),
        orEmpty(sources.mistakes.list()),
        orEmpty(sources.cards.list()),
        orEmpty(sources.subjects.list()),
      ])
      return searchCorpus(text, { notes, mistakes, cards, subjects }, limit)
    },
  }
}
