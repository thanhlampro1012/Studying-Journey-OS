/**
 * Đổi `[[Tên]]` thành link Markdown `[Tên](#wiki:<mã hóa>)` để react-markdown render được và
 * UI bắt sự kiện bấm. Không đụng vào nội dung trong code block / inline code.
 */

const CODE_SEGMENT = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/g
const WIKI_LINK = /\[\[([^[\]\n]+?)\]\]/g
export const WIKI_HREF_PREFIX = '#wiki:'

export function wikiLinksToMarkdown(markdown: string): string {
  return markdown
    .split(CODE_SEGMENT)
    .map((part, i) =>
      i % 2 === 1 // phần lẻ sau split với nhóm bắt = đoạn code -> giữ nguyên
        ? part
        : part.replace(WIKI_LINK, (whole, inner: string) => {
            const [targetRaw, labelRaw] = inner.split('|')
            const target = targetRaw?.trim() ?? ''
            if (!target) return whole
            const label = (labelRaw?.trim() || target).replace(/[[\]]/g, '')
            return `[${label}](${WIKI_HREF_PREFIX}${encodeURIComponent(target)})`
          }),
    )
    .join('')
}

/** Lấy lại tên ghi chú đích từ href; null nếu không phải wiki-link. */
export function wikiTargetFromHref(href: string | undefined): string | null {
  if (!href?.startsWith(WIKI_HREF_PREFIX)) return null
  try {
    return decodeURIComponent(href.slice(WIKI_HREF_PREFIX.length))
  } catch {
    return null
  }
}
