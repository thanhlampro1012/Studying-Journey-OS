/**
 * Neo trang bài giảng (Smart PDF-to-Mistake & Lecture Page Anchor).
 * Xây URL mở thẳng Split Reader tại đúng tài liệu và số trang cần xem lại.
 */

export interface PageAnchorInput {
  docId?: string | null
  page?: number | null
  subjectId?: string | null
}

/** Trả đường dẫn `/reader?...` để nhảy thẳng tới trang bài giảng, hoặc `null` nếu chưa gắn neo. */
export function buildReaderPageUrl({ docId, page, subjectId }: PageAnchorInput): string | null {
  const cleanDoc = docId?.trim() || null
  const cleanPage = typeof page === 'number' && Number.isFinite(page) && page > 0 ? Math.floor(page) : null
  const cleanSubject = subjectId?.trim() || null
  if (!cleanDoc && !cleanPage) return null

  const params = new URLSearchParams()
  if (cleanDoc) params.set('doc', cleanDoc)
  else if (cleanSubject) params.set('subject', cleanSubject)
  if (cleanPage) params.set('page', String(cleanPage))
  return `/reader?${params.toString()}`
}

export function formatPageAnchorLabel(page?: number | null, docName?: string | null): string | null {
  const cleanPage = typeof page === 'number' && Number.isFinite(page) && page > 0 ? Math.floor(page) : null
  const cleanName = docName?.trim() || null
  if (cleanName && cleanPage) return `${cleanName} · tr. ${cleanPage}`
  if (cleanPage) return `Trang ${cleanPage}`
  if (cleanName) return cleanName
  return null
}
