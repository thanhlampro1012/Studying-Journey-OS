/**
 * Mấy nút chèn nhanh khi viết ghi chú, cho người không nhớ cú pháp Markdown.
 * Hàm thuần: nhận nội dung + vùng đang chọn, trả về nội dung mới và vùng nên chọn tiếp.
 */
export type NoteMark = 'heading' | 'list' | 'bold' | 'formula' | 'table' | 'link'

export const NOTE_MARKS: readonly { mark: NoteMark; label: string }[] = [
  { mark: 'heading', label: 'Đề mục' },
  { mark: 'list', label: 'Gạch đầu dòng' },
  { mark: 'bold', label: 'Đậm' },
  { mark: 'formula', label: 'Công thức' },
  { mark: 'table', label: 'Bảng' },
  { mark: 'link', label: 'Nối trang khác' },
]

export interface Edit {
  text: string
  start: number
  end: number
}

const WRAP: Partial<Record<NoteMark, { before: string; after: string; sample: string }>> = {
  bold: { before: '**', after: '**', sample: 'chữ đậm' },
  formula: { before: '$', after: '$', sample: 'E = mc^2' },
  link: { before: '[[', after: ']]', sample: 'Tên trang ghi chú' },
}
const PREFIX: Partial<Record<NoteMark, string>> = { heading: '## ', list: '- ' }
const TABLE = '| Khái niệm | Ý nghĩa |\n| --- | --- |\n|  |  |\n'

export function insertMark(text: string, start: number, end: number, mark: NoteMark): Edit {
  const wrap = WRAP[mark]
  if (wrap) {
    const inner = text.slice(start, end) || wrap.sample
    const from = start + wrap.before.length
    return { text: text.slice(0, start) + wrap.before + inner + wrap.after + text.slice(end), start: from, end: from + inner.length }
  }

  const prefix = PREFIX[mark]
  if (prefix) {
    // Thêm vào đầu mọi dòng có dính vùng chọn; bấm lần nữa thì gỡ ra
    const lineStart = text.lastIndexOf('\n', start - 1) + 1
    const nextBreak = text.indexOf('\n', end)
    const lineEnd = nextBreak < 0 ? text.length : nextBreak
    const lines = text.slice(lineStart, lineEnd).split('\n')
    const on = lines.every((l) => l.startsWith(prefix))
    const next = lines.map((l) => (on ? l.slice(prefix.length) : prefix + l)).join('\n')
    const caret = lineStart + next.length
    return { text: text.slice(0, lineStart) + next + text.slice(lineEnd), start: lines.length > 1 ? lineStart : caret, end: caret }
  }

  // Bảng phải đứng riêng một đoạn thì Markdown mới nhận ra
  const before = text.slice(0, end)
  const gap = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  const cell = before.length + gap.length + TABLE.indexOf('|  |') + 2
  return { text: before + gap + TABLE + text.slice(end), start: cell, end: cell }
}
