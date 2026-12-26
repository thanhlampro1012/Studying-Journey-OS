/**
 * Trình phân tích lịch `.ics` (RFC 5545) thuần TypeScript — không cần thư viện ngoài.
 * Hỗ trợ:
 * - Gộp dòng bị gấp (folded lines bắt đầu bằng khoảng trắng hoặc tab).
 * - `DTSTART` / `DTEND` dạng giờ địa phương (`YYYYMMDDTHHMMSS`), UTC (`...Z`), hoặc có `TZID=...`.
 * - `RRULE` chứa `BYDAY=MO,WE,FR` để mở rộng tiết học lặp lại nhiều thứ trong tuần.
 * - Tự ghép `subjectId` nếu tiêu đề chứa mã môn hoặc tên môn (không phân biệt dấu).
 */
import { normalizeVi } from '@/lib/search'
import { TimetableSlotSchema, type Subject, type TimetableSlot } from '@/types/domain'
import { jsDayToIsoDay, sortTimetableSlots } from './timetable'

const BYDAY_MAP: Record<string, number> = {
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
  SU: 7,
}

export interface IcsImportResult {
  slots: TimetableSlot[]
  warnings: string[]
}

function unfoldLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = normalized.split('\n')
  const out: string[] = []
  for (const line of lines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
      out[out.length - 1] += line.slice(1)
    } else {
      out.push(line)
    }
  }
  return out
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim()
}

function parseIcsDateTime(rawValue: string, tzid?: string): { dayOfWeek: number; hhmm: string } | null {
  const value = rawValue.trim()
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i.exec(value)
  if (!match) return null
  const [, yStr, moStr, dStr, hStr, miStr, sStr = '00', utc] = match
  const y = Number(yStr)
  const mo = Number(moStr)
  const d = Number(dStr)
  const h = Number(hStr)
  const mi = Number(miStr)
  const s = Number(sStr)
  const pad = (n: number) => String(n).padStart(2, '0')
  if (utc) {
    const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s))
    if (Number.isNaN(date.getTime())) return null
    if (tzid) {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: tzid,
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).formatToParts(date)
        const wk = parts.find((p) => p.type === 'weekday')?.value ?? ''
        const hh = parts.find((p) => p.type === 'hour')?.value ?? '00'
        const mm = parts.find((p) => p.type === 'minute')?.value ?? '00'
        const wkMap: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }
        if (wkMap[wk]) return { dayOfWeek: wkMap[wk], hhmm: `${hh}:${mm}` }
      } catch {
        // fallback về múi giờ hệ thống
      }
    }
    return {
      dayOfWeek: jsDayToIsoDay(date.getDay()),
      hhmm: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
    }
  }
  // Giờ lịch địa phương hoặc có TZID: giữ nguyên đúng thứ/giờ theo ngày lịch (tránh lệch thứ qua 00:00 UTC/DST).
  const cal = new Date(Date.UTC(y, mo - 1, d, h, mi, s))
  if (Number.isNaN(cal.getTime())) return null
  return {
    dayOfWeek: jsDayToIsoDay(cal.getUTCDay()),
    hhmm: `${pad(h)}:${pad(mi)}`,
  }
}

function parseByDay(rrule: string | undefined): number[] {
  if (!rrule) return []
  const match = /(?:^|;)BYDAY=([A-Z0-9,+-]+)/i.exec(rrule)
  if (!match?.[1]) return []
  const days: number[] = []
  for (const token of match[1].split(',')) {
    const code = token.slice(-2).toUpperCase()
    const mapped = BYDAY_MAP[code]
    if (mapped && !days.includes(mapped)) days.push(mapped)
  }
  return days
}

function matchSubjectId(summary: string, subjects: readonly Pick<Subject, 'id' | 'code' | 'name'>[]): string | null {
  const normSummary = normalizeVi(summary)
  for (const s of subjects) {
    if (s.code && normSummary.includes(normalizeVi(s.code))) return s.id
  }
  for (const s of subjects) {
    const normName = normalizeVi(s.name)
    if (normName.length >= 3 && normSummary.includes(normName)) return s.id
  }
  return null
}

export function parseIcsTimetable(
  rawText: string,
  subjects: readonly Pick<Subject, 'id' | 'code' | 'name'>[] = [],
  generateId: () => string = () => crypto.randomUUID(),
): IcsImportResult {
  const lines = unfoldLines(rawText)
  const slots: TimetableSlot[] = []
  const warnings: string[] = []
  const seen = new Set<string>()

  let inEvent = false
  let inAlarm = false
  let fields: Record<string, string> = {}
  let fieldTz: Record<string, string> = {}

  const flushEvent = () => {
    const summary = unescapeIcsText(fields.SUMMARY ?? '')
    const start = fields.DTSTART ? parseIcsDateTime(fields.DTSTART, fieldTz.DTSTART) : null
    const end = fields.DTEND ? parseIcsDateTime(fields.DTEND, fieldTz.DTEND) : null
    if (!summary || !start || !end) {
      if (summary) warnings.push(`Bỏ qua sự kiện "${summary}" vì thiếu giờ bắt đầu/kết thúc hợp lệ.`)
      return
    }
    if (end.hhmm <= start.hhmm) {
      warnings.push(`Bỏ qua sự kiện "${summary}" vì giờ kết thúc (${end.hhmm}) không sau giờ bắt đầu (${start.hhmm}).`)
      return
    }
    const days = parseByDay(fields.RRULE)
    const targetDays = days.length > 0 ? days : [start.dayOfWeek]
    const room = fields.LOCATION ? unescapeIcsText(fields.LOCATION).slice(0, 80) : null
    const note = fields.DESCRIPTION ? unescapeIcsText(fields.DESCRIPTION).slice(0, 280) : null
    const subjectId = matchSubjectId(summary, subjects)

    for (const dayOfWeek of targetDays) {
      const dedupeKey = `${dayOfWeek}|${start.hhmm}|${end.hhmm}|${summary.toLowerCase()}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      const parsed = TimetableSlotSchema.safeParse({
        id: generateId(),
        subjectId,
        title: summary.slice(0, 140),
        dayOfWeek,
        startTime: start.hhmm,
        endTime: end.hhmm,
        room,
        note,
      })
      if (parsed.success) slots.push(parsed.data)
      else warnings.push(`Bỏ qua "${summary}": ${parsed.error.issues[0]?.message ?? 'không hợp lệ'}.`)
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true
      inAlarm = false
      fields = {}
      fieldTz = {}
      continue
    }
    if (trimmed === 'END:VEVENT') {
      if (inEvent) flushEvent()
      inEvent = false
      inAlarm = false
      fields = {}
      fieldTz = {}
      continue
    }
    if (!inEvent) continue
    if (trimmed === 'BEGIN:VALARM') {
      inAlarm = true
      continue
    }
    if (trimmed === 'END:VALARM') {
      inAlarm = false
      continue
    }
    if (inAlarm) continue
    const sep = line.indexOf(':')
    if (sep <= 0) continue
    const rawKey = line.slice(0, sep)
    const parts = rawKey.split(';')
    const propName = parts[0]?.trim().toUpperCase()
    if (!propName) continue
    for (let i = 1; i < parts.length; i++) {
      const m = /^TZID=(.+)$/i.exec(parts[i]?.trim() ?? '')
      if (m?.[1]) fieldTz[propName] = m[1].replace(/^"|"$/g, '')
    }
    fields[propName] = line.slice(sep + 1)
  }

  return { slots: sortTimetableSlots(slots), warnings }
}
