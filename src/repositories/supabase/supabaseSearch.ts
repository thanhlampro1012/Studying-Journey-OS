/**
 * Cloud Mode: Ctrl+K gọi RPC `search_workspace` (database/004) — PostgreSQL tìm toàn văn không dấu
 * bằng chỉ mục GIN, nên không phải tải mọi ghi chú về trình duyệt để lọc như Guest Mode.
 * Hàm chạy SECURITY INVOKER: RLS vẫn áp dụng, mỗi người chỉ tìm thấy dữ liệu của mình.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { findSnippet } from '@/lib/search'
import { cardTitle } from '@/lib/workspaceSearch'
import { SEARCH_MAX_RESULTS, SearchKindSchema, type SearchHit } from '@/types/search'
import type { SearchRepository } from '../IRepository'
import { unwrap } from './unwrap'

export const SearchRowSchema = z.object({
  entity_type: z.string(),
  entity_id: z.string().min(1),
  title: z.string(),
  subject_id: z.string().nullable(),
  excerpt: z.string().nullable(),
  rank_score: z.number(),
})

/** Hàng RPC -> SearchHit. Loại lạ (server mới hơn client) bị bỏ qua thay vì làm hỏng cả danh sách. */
export function toSearchHits(rows: unknown, query: string): SearchHit[] {
  const hits: SearchHit[] = []
  for (const row of z.array(SearchRowSchema).parse(rows)) {
    const kind = SearchKindSchema.safeParse(row.entity_type)
    if (!kind.success) continue
    hits.push({
      kind: kind.data,
      id: row.entity_id,
      title: kind.data === 'card' ? cardTitle(row.title) : row.title,
      subjectId: row.subject_id,
      // Server cắt ~240 ký tự quanh chỗ khớp; client cắt gọn lại cho vừa một dòng
      excerpt: row.excerpt ? (findSnippet(query, row.excerpt) ?? row.excerpt.trim()) : null,
      score: row.rank_score,
    })
  }
  return hits
}

export function createSupabaseSearch(client: SupabaseClient): SearchRepository {
  return {
    query: async (text, limit = SEARCH_MAX_RESULTS) => {
      const rows = unwrap(await client.rpc('search_workspace', { p_query: text, p_limit: limit }))
      return toSearchHits(rows, text)
    },
  }
}
