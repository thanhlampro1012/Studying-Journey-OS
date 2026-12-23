/**
 * Kết quả NỘI DUNG trong Ctrl+K: ghi chú, lỗi sai, thẻ ôn (qua `repo.search`) và PDF trên máy.
 * Chỉ tìm khi gõ >= 2 ký tự để danh sách lệnh không bị ngập khi chưa gõ gì.
 * - Guest: tìm trên IndexedDB (lib/workspaceSearch.ts), tức thì.
 * - Cloud: RPC FTS `search_workspace` (database/004), chờ 200ms sau phím cuối để không gọi server mỗi phím;
 *   mất mạng thì OfflineRepository tự tìm trên bản đệm.
 * Kết quả đã được xếp hạng ở tầng tìm kiếm -> palette hiện nguyên thứ tự, không lọc lại (`ranked`).
 */
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { FileText, Layers, NotebookPen, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useRepository } from '@/app/RepositoryProvider'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { kindOfDocument } from '@/features/viewer/lib/fileKind'
import { useViewerStore } from '@/features/viewer/viewerStore'
import { normalizeVi } from '@/lib/search'
import { MIN_SEARCH_QUERY } from '@/lib/workspaceSearch'
import type { SearchHit, SearchKind } from '@/types/search'
import type { CommandItem } from './useCommands'

export const MIN_CONTENT_QUERY = MIN_SEARCH_QUERY
const CLOUD_DEBOUNCE_MS = 200

const KIND: Record<Exclude<SearchKind, 'subject'>, { group: CommandItem['group']; icon: LucideIcon }> = {
  note: { group: 'Ghi chú', icon: NotebookPen },
  mistake: { group: 'Lỗi sai', icon: TriangleAlert },
  card: { group: 'Thẻ ôn', icon: Layers },
}

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    if (delayMs === 0) return
    const t = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(t)
  }, [value, delayMs])
  return delayMs === 0 ? value : debounced
}

export function useWorkspaceSearch(query: string) {
  const repo = useRepository()
  const text = useDebounced(query.trim(), repo.mode === 'cloud' ? CLOUD_DEBOUNCE_MS : 0)
  const enabled = normalizeVi(text).length >= MIN_SEARCH_QUERY
  return useQuery({
    queryKey: [repo.mode, 'search', text],
    queryFn: () => repo.search.query(text),
    enabled,
    staleTime: 10_000,
    // Gõ tiếp thì giữ kết quả cũ tới khi có kết quả mới -> danh sách không nháy trống
    placeholderData: keepPreviousData,
  })
}

export function useContentCommands(query: string): CommandItem[] {
  const navigate = useNavigate()
  const search = useWorkspaceSearch(query)
  const docs = useLocalDocuments()
  if (normalizeVi(query).length < MIN_CONTENT_QUERY) return []

  const open = (hit: SearchHit) => {
    if (hit.kind === 'note') void navigate(`/reader?note=${encodeURIComponent(hit.id)}`)
    else if (hit.kind === 'mistake') void navigate(`/mistakes?q=${encodeURIComponent(hit.title)}`)
    else void navigate('/review')
  }

  const items: CommandItem[] = []
  for (const hit of search.data ?? []) {
    if (hit.kind === 'subject') continue // môn học đã có sẵn trong nhóm "Môn học" của useCommands
    items.push({
      id: `${hit.kind}-${hit.id}`,
      group: KIND[hit.kind].group,
      label: hit.title,
      hint: hit.excerpt ?? undefined,
      icon: KIND[hit.kind].icon,
      ranked: true,
      run: () => open(hit),
    })
  }
  for (const d of docs.data ?? []) {
    items.push({
      id: `doc-${d.id}`,
      group: 'Tài liệu',
      label: d.name,
      hint: d.totalPages ? `Đang ở trang ${d.lastPage}/${d.totalPages}` : undefined,
      keywords: ['pdf', 'file', 'tai lieu', d.fileName],
      icon: FileText,
      // PDF -> Reader (nhớ trang, tạo thẻ); loại khác -> panel xem nhanh, không rời trang đang ở
      run: () => (kindOfDocument(d) === 'pdf' ? void navigate(`/reader?doc=${encodeURIComponent(d.id)}`) : useViewerStore.getState().show(d.id)),
    })
  }
  return items
}
