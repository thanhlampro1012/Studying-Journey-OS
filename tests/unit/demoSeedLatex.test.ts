/**
 * Chống tái phát: dấu "\" trong LaTeX từng bị mất khi sinh dữ liệu demo (\frac -> ký tự form-feed),
 * công thức hiện màu đỏ trước mặt nhà tuyển dụng. Mọi công thức trong seed phải render được.
 */
import { describe, expect, it } from 'vitest'
import katex from 'katex'
import rawSeed from '@contracts/demo_seed_data.json'
import { parseDemoSeed } from '@/types/seed'

const seed = parseDemoSeed(rawSeed)
const texts = [
  ...seed.notes.map((n) => ({ id: n.id, md: n.contentMd })),
  ...seed.cards.flatMap((c) => [
    { id: `${c.id}.front`, md: c.frontMd },
    { id: `${c.id}.back`, md: c.backMd },
  ]),
]

/** Lấy các đoạn $...$ / $$...$$, bỏ qua code block và inline code (có thể chứa dấu $). */
function extractMath(md: string): string[] {
  const prose = md.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '')
  return [...prose.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)].map((m) => (m[1] ?? m[2] ?? '').trim())
}

describe('LaTeX trong dữ liệu demo', () => {
  it('có công thức để kiểm tra', () => {
    expect(texts.flatMap((t) => extractMath(t.md)).length).toBeGreaterThan(3)
  })

  it.each(texts)('$id: không có ký tự điều khiển, mọi công thức render được', ({ md }) => {
    // oxlint-disable-next-line no-control-regex -- cố ý: kiểm tra seed KHÔNG chứa ký tự điều khiển
    expect(md).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/)
    for (const tex of extractMath(md)) {
      expect(() => katex.renderToString(tex, { throwOnError: true, strict: 'ignore' })).not.toThrow()
    }
  })
})
