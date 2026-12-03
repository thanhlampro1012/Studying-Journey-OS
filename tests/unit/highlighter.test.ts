import { describe, expect, it } from 'vitest'
import { highlightCode, normalizeLang } from '@/lib/markdown/highlighter'

describe('normalizeLang', () => {
  it.each([
    ['c++', 'cpp'],
    ['PY', 'python'],
    ['ts', 'typescript'],
    ['sql', 'sql'],
    ['brainfuck', null],
    [undefined, null],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeLang(input)).toBe(expected)
  })
})

describe('highlightCode', () => {
  it('tô màu C++ và escape ký tự HTML trong code', async () => {
    const html = await highlightCode('if (a < b && x > 0) cout << "<b>";', 'cpp')
    expect(html).toContain('<pre class="shiki')
    // 2 theme: mỗi token mang màu cho cả giao diện sáng và tối
    expect(html).toContain('--shiki-light:')
    expect(html).toContain('--shiki-dark:')
    expect(html).not.toContain('<b>') // thẻ trong chuỗi code phải được escape
    expect(html).toContain('&#x3C;b>')
  })
})
