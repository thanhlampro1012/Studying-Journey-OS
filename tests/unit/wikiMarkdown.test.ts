import { describe, expect, it } from 'vitest'
import { wikiLinksToMarkdown, wikiTargetFromHref } from '@/lib/markdown/wikiMarkdown'

describe('wikiLinksToMarkdown', () => {
  it('đổi [[Tên]] và [[Tên|nhãn]] thành link #wiki:', () => {
    expect(wikiLinksToMarkdown('Xem [[Mạng máy tính]] và [[OSPF|giao thức]]')).toBe(
      'Xem [Mạng máy tính](#wiki:M%E1%BA%A1ng%20m%C3%A1y%20t%C3%ADnh) và [giao thức](#wiki:OSPF)',
    )
  })

  it('giữ nguyên trong code block và inline code', () => {
    const md = '`[[A]]`\n```\n[[B]]\n```\n[[C]]'
    expect(wikiLinksToMarkdown(md)).toBe('`[[A]]`\n```\n[[B]]\n```\n[C](#wiki:C)')
  })

  it('khứ hồi qua href', () => {
    const md = wikiLinksToMarkdown('[[Dijkstra vs Bellman-Ford — Khi nào dùng thuật toán nào?]]')
    const href = /\((#wiki:[^)]+)\)/.exec(md)?.[1]
    expect(wikiTargetFromHref(href)).toBe('Dijkstra vs Bellman-Ford — Khi nào dùng thuật toán nào?')
  })

  it('href thường hoặc hỏng -> null', () => {
    expect(wikiTargetFromHref('https://vnexpress.net')).toBeNull()
    expect(wikiTargetFromHref(undefined)).toBeNull()
    expect(wikiTargetFromHref('#wiki:%E0%A4%A')).toBeNull()
  })
})
