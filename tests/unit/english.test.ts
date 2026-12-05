import { describe, expect, it } from 'vitest'
import { parseLinhLamStats } from '@/features/english/lib/linhlamStats'
import { buildClaudePrompt, claudeChatUrl, CLAUDE_NEW_CHAT, MAX_SELECTION, MAX_URL_PROMPT } from '@/features/english/lib/claudePrompt'
import { readAppUrl } from '@/lib/env'

const NOW = new Date(2026, 11, 5, 10, 0) // 05/12/2026 10:00 giờ địa phương
const DAY = 86_400_000
const t = NOW.getTime()

/** progress = [box, due, seen, right, wrong, last, ...] như LinhLam gói. */
function snapshot(extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    v: 5,
    updatedAt: t,
    presetResetAt: 0,
    progress: {
      a: [2, t - DAY, 3, 2, 1, t - 2 * DAY], // đến hạn
      b: [3, t + DAY, 2, 2, 0, t - DAY], // chưa đến hạn
      c: [0, 0, 0, 0, 0, 0], // chưa học
    },
    mine: [{ id: 's1', cards: [{ id: 'x', srs: { box: 1, due: t - 1000, seen: 1, last: t - DAY } }, { id: 'y', srs: { box: 0, due: 0, seen: 0 } }, 'thẻ hỏng'] }],
    dailyDev: {
      dev1: { '2026-12-05': { r: 10, ok: 8, bad: 2, nw: 3 }, '2026-12-04': { r: 5 }, '2026-12-03': { pron: 2 } },
      dev2: { '2026-12-05': { r: 4, ok: 4, nw: 1 }, '2026-12-01': { r: 7 } },
    },
    ...extra,
  })
}

describe('parseLinhLamStats — đọc tiến độ LinhLamEnglish (chỉ đọc)', () => {
  it('đếm từ đến hạn (đã học + due <= bây giờ) ở cả bộ có sẵn lẫn bộ tự tạo, bỏ thẻ hỏng', () => {
    const s = parseLinhLamStats(snapshot(), NOW)
    expect(s?.dueNow).toBe(2) // a + x
    expect(s?.learned).toBe(3) // a, b, x
  })

  it('cộng bộ đếm theo ngày của mọi thiết bị; chuỗi ngày dừng ở ngày trống', () => {
    const s = parseLinhLamStats(snapshot(), NOW)
    expect(s?.today).toEqual({ reviews: 14, correct: 12, wrong: 2, newWords: 4 })
    expect(s?.streak).toBe(3) // 05, 04, 03 (luyện phát âm cũng tính); 02 trống
    expect(s?.lastDays).toHaveLength(14)
    expect(s?.lastDays.at(-1)).toEqual({ day: '2026-12-05', reviews: 14, newWords: 4 })
    expect(s?.lastDays.find((d) => d.day === '2026-12-01')?.reviews).toBe(7)
  })

  it('hôm nay chưa học thì chuỗi tính từ hôm qua', () => {
    const s = parseLinhLamStats(snapshot({ dailyDev: { d: { '2026-12-04': { r: 1 }, '2026-12-03': { r: 1 } } } }), NOW)
    expect(s?.streak).toBe(2)
  })

  it('bỏ tiến độ cũ hơn lần "đặt lại bộ có sẵn" (presetResetAt)', () => {
    const s = parseLinhLamStats(snapshot({ presetResetAt: t - 1.5 * DAY }), NOW)
    expect(s?.dueNow).toBe(1) // a (last = t-2 ngày) bị bỏ, còn x
  })

  it('không có dữ liệu / JSON hỏng / sai phiên bản -> null; trường lạ không làm sập', () => {
    expect(parseLinhLamStats(null, NOW)).toBeNull()
    expect(parseLinhLamStats('{oops', NOW)).toBeNull()
    expect(parseLinhLamStats(JSON.stringify({ v: 3, sets: [] }), NOW)).toBeNull()
    const s = parseLinhLamStats(JSON.stringify({ v: 5, progress: 'lạ', mine: 42, dailyDev: null }), NOW)
    expect(s).toMatchObject({ dueNow: 0, learned: 0, streak: 0 })
  })
})

describe('Hỏi Claude — soạn câu hỏi gửi claude.ai', () => {
  it('kèm ngữ cảnh + đoạn bôi đen (gọn khoảng trắng, cắt bớt nếu quá dài)', () => {
    const p = buildClaudePrompt({ question: ' commute là gì? ', place: 'Từ vựng', selection: 'daily\n\n  commute ' })
    expect(p).toContain('Mình đang học ở: Từ vựng.')
    expect(p).toContain('"""daily commute"""')
    expect(p.endsWith('Câu hỏi: commute là gì?')).toBe(true)
    const long = buildClaudePrompt({ question: 'q', place: 'x', selection: 'a'.repeat(MAX_SELECTION + 50) })
    expect(long).toContain(`${'a'.repeat(MAX_SELECTION)}…`)
    expect(buildClaudePrompt({ question: 'q', place: 'x', selection: '   ' })).not.toContain('Đoạn mình đang xem')
  })

  it('câu ngắn điền sẵn qua ?q=, câu dài chỉ mở chat trống (nội dung nằm trong clipboard)', () => {
    const short = claudeChatUrl('Xin chào & cảm ơn')
    expect(short.prefilled).toBe(true)
    expect(short.url).toBe(`${CLAUDE_NEW_CHAT}?q=${encodeURIComponent('Xin chào & cảm ơn')}`)
    expect(claudeChatUrl('x'.repeat(MAX_URL_PROMPT + 1))).toEqual({ url: CLAUDE_NEW_CHAT, prefilled: false })
  })
})

describe('readAppUrl — địa chỉ app nhúng', () => {
  it('chỉ nhận https hoặc localhost; sai thì dùng giá trị mặc định', () => {
    expect(readAppUrl('https://a.github.io/x/', null)).toBe('https://a.github.io/x/')
    expect(readAppUrl('http://localhost:5174/', null)).toBe('http://localhost:5174/')
    expect(readAppUrl('http://evil.example/', 'fb')).toBe('fb')
    expect(readAppUrl('javascript:alert(1)', null)).toBeNull()
    expect(readAppUrl(undefined, 'fb')).toBe('fb')
  })
})
