/**
 * Kết quả tìm kiếm toàn workspace (Ctrl+K). Cùng một hình dạng cho cả hai chế độ:
 * Guest tìm trên IndexedDB (lib/workspaceSearch.ts), Cloud gọi RPC `search_workspace` (database/004).
 */
import { z } from 'zod'

export const SearchKindSchema = z.enum(['note', 'mistake', 'card', 'subject'])
export type SearchKind = z.infer<typeof SearchKindSchema>

export const SearchHitSchema = z.object({
  kind: SearchKindSchema,
  id: z.string().min(1),
  title: z.string(),
  subjectId: z.string().nullable(),
  /** Đoạn trích quanh chỗ khớp (đã cắt gọn), null nếu chỉ khớp tiêu đề. */
  excerpt: z.string().nullable(),
  score: z.number(),
})
export type SearchHit = z.infer<typeof SearchHitSchema>

export const SEARCH_MAX_RESULTS = 20
