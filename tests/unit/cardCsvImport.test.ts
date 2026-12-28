import { describe, expect, it } from 'vitest'
import { normalizeCardFrontKey, parseCardImportText } from '@/features/review/lib/cardCsvImport'

describe('parseCardImportText (Anki TSV / CSV)', () => {
  it('nhập chuẩn định dạng Anki TSV kèm dòng chú thích #separator và chống trùng', () => {
    const raw = [
      '#separator:tab',
      '#html:false',
      'Front\tBack',
      'Định lý Pythagoras\ta^2 + b^2 = c^2',
      'Big-O của Binary Search\tO(log n)',
      'Định lý Pythagoras\tTrùng lặp phải bỏ qua',
      'Thiếu mặt sau\t',
    ].join('\n')

    const res = parseCardImportText(raw)
    expect(res.cards).toHaveLength(2)
    expect(res.cards[0]).toEqual({ frontMd: 'Định lý Pythagoras', backMd: 'a^2 + b^2 = c^2' })
    expect(res.cards[1]).toEqual({ frontMd: 'Big-O của Binary Search', backMd: 'O(log n)' })
    expect(res.skipped).toBe(2)
  })

  it('bảo toàn thẻ Markdown/code nhiều dòng có dấu # và bỏ qua dòng trống đầu trước header', () => {
    const raw = `\n\uFEFF"Mặt trước","Mặt sau"\n"Cú pháp C","Dùng lệnh:\n#include <stdio.h>\n# Ghi chú"\n"HTTP 204","No Content"`
    const existing = new Set([normalizeCardFrontKey('HTTP 204')])
    const res = parseCardImportText(raw, existing)
    expect(res.cards).toHaveLength(1)
    expect(res.cards[0]?.frontMd).toBe('Cú pháp C')
    expect(res.cards[0]?.backMd).toContain('#include <stdio.h>')
    expect(res.cards[0]?.backMd).toContain('# Ghi chú')
    expect(res.skipped).toBe(1)
  })
})
