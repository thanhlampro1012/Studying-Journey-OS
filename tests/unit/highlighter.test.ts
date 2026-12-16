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

  it('tải lười một lần khi gọi song song cùng ngôn ngữ Python', async () => {
    const [first, second] = await Promise.all([
      highlightCode('def add(a, b): return "<ok>"', 'py'),
      highlightCode('print(add(1, 2))', 'python'),
    ])
    expect(first).toContain('<pre class="shiki')
    expect(first).toContain('&#x3C;ok>')
    expect(second).toContain('<pre class="shiki')
  })

  it('từ chối ngôn ngữ không hỗ trợ', async () => {
    await expect(highlightCode('++++', 'brainfuck')).rejects.toThrow('Ngôn ngữ không hỗ trợ: brainfuck')
  })
})
