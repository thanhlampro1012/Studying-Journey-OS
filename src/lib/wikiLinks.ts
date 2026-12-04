/**
 * Trích `[[Tên ghi chú]]` từ Markdown để dựng Knowledge Graph (Chặng 5).
 * Repository gọi hàm này mỗi khi lưu ghi chú -> cột `wiki_links` luôn khớp nội dung,
 * UI không phải tự nhớ cập nhật.
 *
 * Bỏ qua liên kết nằm trong code (```khối``` hoặc `inline`) vì đó thường là ví dụ cú pháp.
 * Hỗ trợ bí danh kiểu Obsidian: [[Tên thật|chữ hiển thị]] -> "Tên thật".
 */

const FENCED_CODE = /```[\s\S]*?```|~~~[\s\S]*?~~~/g
const INLINE_CODE = /`[^`\n]*`/g
const WIKI_LINK = /\[\[([^[\]\n]+?)\]\]/g

export function extractWikiLinks(markdown: string): string[] {
  const text = markdown.replace(FENCED_CODE, '').replace(INLINE_CODE, '')
  const seen = new Set<string>()
  const result: string[] = []
  for (const match of text.matchAll(WIKI_LINK)) {
    const target = (match[1] ?? '').split('|')[0]?.trim() ?? ''
    const key = target.toLocaleLowerCase('vi')
    if (target && !seen.has(key)) {
      seen.add(key)
      result.push(target)
    }
  }
  return result
}
