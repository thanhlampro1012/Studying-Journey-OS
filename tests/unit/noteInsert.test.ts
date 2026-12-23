import { describe, expect, it } from 'vitest'
import { insertMark } from '@/features/reader/lib/noteInsert'

const picked = (e: { text: string; start: number; end: number }) => e.text.slice(e.start, e.end)

describe('insertMark: nút chèn nhanh trong ghi chú', () => {
  it('bọc đoạn đang chọn, giữ nguyên vùng chọn', () => {
    const e = insertMark('định lý Bayes rất hay', 8, 13, 'bold')
    expect(e.text).toBe('định lý **Bayes** rất hay')
    expect(picked(e)).toBe('Bayes')
  })

  it('chưa chọn gì thì chèn chữ mẫu và chọn sẵn để gõ đè', () => {
    const e = insertMark('', 0, 0, 'link')
    expect(e.text).toBe('[[Tên trang ghi chú]]')
    expect(picked(e)).toBe('Tên trang ghi chú')
  })

  it('gạch đầu dòng mọi dòng đang chọn, bấm lần nữa thì gỡ', () => {
    const on = insertMark('một\nhai\nba', 1, 6, 'list')
    expect(on.text).toBe('- một\n- hai\nba')
    expect(insertMark(on.text, on.start, on.end, 'list').text).toBe('một\nhai\nba')
  })

  it('đề mục đặt ở đầu dòng dù con trỏ ở giữa, con trỏ về cuối dòng', () => {
    const e = insertMark('mở đầu\nTầng giao vận', 12, 12, 'heading')
    expect(e.text).toBe('mở đầu\n## Tầng giao vận')
    expect(e.start).toBe(e.text.length)
  })

  it('bảng luôn cách đoạn trên một dòng trống', () => {
    expect(insertMark('chữ', 3, 3, 'table').text).toMatch(/^chữ\n\n\| Khái niệm/)
    expect(insertMark('chữ\n', 4, 4, 'table').text).toMatch(/^chữ\n\n\| Khái niệm/)
    expect(insertMark('', 0, 0, 'table').text).toMatch(/^\| Khái niệm/)
  })
})
