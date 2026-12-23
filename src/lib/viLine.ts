/**
 * Đọc một dòng tiếng Việt gõ tự nhiên: ngày ("mai", "thứ 6 tuần sau", "25/12") và tên môn.
 * Dùng cho ô ghi việc và ô ghi thời khoá biểu. Hàm thuần, nhận `now` để test được.
 */
import type { Subject } from '@/types/domain'
import { normalizeVi } from './search'

/** Dòng gốc và bản không dấu CÙNG độ dài, để vị trí tìm được trên bản không dấu cắt đúng chỗ trên bản gốc. */
export interface Line {
  raw: string
  flat: string
}

export function toLine(text: string): Line {
  const raw = text.normalize('NFC').replace(/\s+/g, ' ').trim()
  const flat = Array.from({ length: raw.length }, (_, i) => normalizeVi(raw[i] ?? '')[0] ?? ' ').join('')
  return { raw, flat }
}

/** Bỏ đoạn [from, to) khỏi dòng. */
export function cut({ raw }: Line, from: number, to: number): Line {
  return toLine(`${raw.slice(0, from)} ${raw.slice(to)}`)
}

/** Dọn dấu câu và từ nối còn sót lại sau khi cắt ngày, giờ, tên môn. */
export function tidy(text: string): string {
  const out = text
    .replace(/\s+([,.;])/g, '$1')
    .replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '')
    .replace(/\s+(môn|vào|hạn|trước|của|cho|lúc|từ|ngày)$/i, '')
    .trim()
  return out ? out[0]?.toLocaleUpperCase('vi') + out.slice(1) : ''
}

const DAY_WORDS: ReadonlyArray<[RegExp, number]> = [
  [/^(thứ hai|thu hai|thứ 2|thu 2|t2)$/, 1],
  [/^(thứ ba|thu ba|thứ 3|thu 3|t3)$/, 2],
  [/^(thứ tư|thu tu|thứ 4|thu 4|t4)$/, 3],
  [/^(thứ năm|thu nam|thứ 5|thu 5|t5)$/, 4],
  [/^(thứ sáu|thu sau|thứ 6|thu 6|t6)$/, 5],
  [/^(thứ bảy|thứ bẩy|thu bay|thứ 7|thu 7|t7)$/, 6],
  [/^(chủ nhật|chu nhat|cn)$/, 7],
]
const DAY_PATTERN = /\b(?:thu (?:hai|ba|tu|nam|sau|bay|[2-7])|t[2-7]|chu nhat|cn)\b/g

/** Các thứ trong tuần có trong dòng (1 = thứ Hai). So cả dấu nên "thứ tự" không bị đọc thành "thứ tư". */
export function findWeekdays(line: Line): { day: number; from: number; to: number }[] {
  const found: { day: number; from: number; to: number }[] = []
  for (const m of line.flat.matchAll(DAY_PATTERN)) {
    const to = m.index + m[0].length
    const original = line.raw.slice(m.index, to).toLocaleLowerCase('vi')
    const day = DAY_WORDS.find(([re]) => re.test(original))?.[1]
    if (day) found.push({ day, from: m.index, to })
  }
  return found
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** 1 = thứ Hai ... 7 = Chủ nhật. */
export const weekdayOf = (d: Date): number => ((d.getDay() + 6) % 7) + 1

/** Lấy ngày ra khỏi dòng. Không thấy ngày nào thì `date` là null và dòng giữ nguyên. */
export function takeDate(line: Line, now: Date): { date: string | null; rest: Line } {
  const take = (from: number, to: number, date: Date) => {
    const lead = /(?:\b(?:han nop|han|truoc|vao|den|ngay)\s+)+$/.exec(line.flat.slice(0, from))
    return { date: isoDay(date), rest: cut(line, lead ? lead.index : from, to) }
  }
  const at = (re: RegExp) => {
    const m = re.exec(line.flat)
    return m ? { m, from: m.index, to: m.index + m[0].length } : null
  }

  const exact = at(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?\b/)
  if (exact) {
    const [, d, mo, y] = exact.m
    const year = y ? Number(y.length === 2 ? `20${y}` : y) : now.getFullYear()
    let date = new Date(year, Number(mo) - 1, Number(d))
    if (date.getMonth() === Number(mo) - 1 && date.getDate() === Number(d)) {
      if (!y && date < addDays(now, -30)) date = new Date(year + 1, Number(mo) - 1, Number(d))
      return take(exact.from, exact.to, date)
    }
  }
  const later = at(/\b(?:sau (\d{1,3}) ngay|(\d{1,3}) ngay nua)\b/)
  if (later) return take(later.from, later.to, addDays(now, Number(later.m[1] ?? later.m[2])))

  const weekday = findWeekdays(line).at(-1)
  if (weekday) {
    const next = /^ tuan (?:sau|toi)\b/.exec(line.flat.slice(weekday.to))
    const today = weekdayOf(now)
    const offset = next ? 7 - today + weekday.day : (weekday.day - today + 7) % 7
    return take(weekday.from, weekday.to + (next?.[0].length ?? 0), addDays(now, offset))
  }
  const words: ReadonlyArray<[RegExp, number]> = [
    [/\b(?:hom nay|toi nay|chieu nay|sang nay|trua nay)\b/, 0],
    [/\b(?:ngay kia|ngay mot)\b/, 2],
    [/\b(?:ngay mai|sang mai|trua mai|chieu mai|toi mai|mai)\b/, 1],
    [/\btuan (?:sau|toi)\b/, 7],
    [/\bcuoi tuan\b/, 7 - weekdayOf(now)],
  ]
  for (const [re, offset] of words) {
    const hit = at(re)
    if (hit) return take(hit.from, hit.to, addDays(now, offset))
  }
  return { date: null, rest: line }
}

/** Từ đầu tên môn quá phổ thông để đoán ra môn. */
const COMMON = new Set(['tieng', 'nhap', 'nguyen', 'phuong', 'thuc', 'lich', 'giai', 'chuyen', 'phan'])

/** Tìm môn được nhắc trong dòng: mã môn, tên đủ, phần đầu của tên hoặc chữ viết tắt. Chỉ nhận khi không lẫn môn khác. */
export function takeSubject<T extends Pick<Subject, 'name' | 'code'>>(line: Line, subjects: readonly T[]): { subject: T | null; rest: Line } {
  let best: { subject: T; from: number; to: number } | null = null
  const names = subjects.map((s) => normalizeVi(s.name).split(/[^a-z0-9]+/).filter(Boolean))
  subjects.forEach((subject, i) => {
    const words = names[i] ?? []
    const labels = new Set<string>()
    if (subject.code) labels.add(normalizeVi(subject.code))
    for (let n = words.length; n >= 1; n--) {
      const head = words.slice(0, n).join(' ')
      const shared = names.some((other, j) => j !== i && other.slice(0, n).join(' ') === head)
      if (!shared && (n > 1 ? head.length >= 5 : head.length >= 4 && !COMMON.has(head))) labels.add(head)
    }
    const initials = words.map((x) => x[0]).join('')
    if (initials.length >= 3) labels.add(initials)
    if (initials.length > 4) labels.add(initials.slice(0, 4))
    for (const label of labels) {
      const m = new RegExp(`(?<![a-z0-9])(?:mon )?${label.replace(/[^a-z0-9]+/g, '[^a-z0-9]+')}(?![a-z0-9])`).exec(line.flat)
      if (m && (!best || m[0].length > best.to - best.from)) best = { subject, from: m.index, to: m.index + m[0].length }
    }
  })
  const hit = best as { subject: T; from: number; to: number } | null
  return hit ? { subject: hit.subject, rest: cut(line, hit.from, hit.to) } : { subject: null, rest: line }
}
