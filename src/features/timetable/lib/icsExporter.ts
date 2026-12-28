/**
 * Xuất thời khóa biểu tuần ra file `.ics` (RFC 5545) thuần TypeScript — không cần thư viện ngoài.
 * Hỗ trợ:
 * - Gắn `DTSTAMP` UTC, `UID` duy nhất, `RRULE:FREQ=WEEKLY;BYDAY=...` cho từng tiết lặp hàng tuần.
 * - Escape đầy đủ `\\`, `;`, `,`, xuống dòng theo chuẩn RFC 5545 và gập dòng ≤ 75 ký tự.
 */
import type { Subject, TimetableSlot } from '@/types/domain'

const ISO_TO_BYDAY: Record<number, string> = {
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
  7: 'SU',
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function formatUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  )
}

/** Tìm ngày thứ `isoDay` (1=T2..7=CN) trong tuần của `anchorDate` (theo lịch địa phương). */
function dateForIsoDay(anchorDate: Date, isoDay: number): Date {
  const jsDay = anchorDate.getDay()
  const anchorIso = jsDay === 0 ? 7 : jsDay
  const delta = isoDay - anchorIso
  return new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() + delta)
}

function formatLocalDateTime(date: Date, hhmm: string): string {
  const [hh = '00', mm = '00'] = hhmm.split(':')
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T` +
    `${pad2(Number(hh) || 0)}${pad2(Number(mm) || 0)}00`
  )
}

const utf8Encoder = new TextEncoder()

/** Gập dòng chuẩn RFC 5545 mục 3.1: mỗi dòng không quá 75 octet UTF-8, cắt đúng ranh giới code-point. */
function foldIcsLine(line: string, maxOctets = 75): string {
  if (utf8Encoder.encode(line).length <= maxOctets) return line
  const chunks: string[] = []
  let current = ''
  let currentBytes = 0
  for (const cp of line) {
    const cpBytes = utf8Encoder.encode(cp).length
    const limit = chunks.length === 0 ? maxOctets : maxOctets - 1
    if (current.length > 0 && currentBytes + cpBytes > limit) {
      chunks.push(current)
      current = cp
      currentBytes = cpBytes
    } else {
      current += cp
      currentBytes += cpBytes
    }
  }
  if (current.length > 0) chunks.push(current)
  return chunks.join('\r\n ')
}

export function exportIcsTimetable(
  slots: readonly TimetableSlot[],
  subjects: readonly Pick<Subject, 'id' | 'code' | 'name'>[] = [],
  now: Date = new Date(),
): string {
  const subjectById = new Map(subjects.map((s) => [s.id, s]))
  const dtstamp = formatUtcStamp(now)
  let timeZone = 'Asia/Ho_Chi_Minh'
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz) timeZone = tz
  } catch {
    // fallback Asia/Ho_Chi_Minh
  }
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyOS//Timetable Export//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:StudyOS Timetable',
    `X-WR-TIMEZONE:${timeZone}`,
  ]

  for (const slot of slots) {
    const byDay = ISO_TO_BYDAY[slot.dayOfWeek]
    if (!byDay) continue
    const dayDate = dateForIsoDay(now, slot.dayOfWeek)
    const subj = slot.subjectId ? subjectById.get(slot.subjectId) : undefined
    const summaryRaw = subj?.code && !slot.title.toUpperCase().includes(subj.code.toUpperCase())
      ? `[${subj.code}] ${slot.title}`
      : slot.title

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:studyos-${slot.id}@studyos.local`)
    lines.push(`DTSTAMP:${dtstamp}`)
    lines.push(`DTSTART:${formatLocalDateTime(dayDate, slot.startTime)}`)
    lines.push(`DTEND:${formatLocalDateTime(dayDate, slot.endTime)}`)
    lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`)
    lines.push(`SUMMARY:${escapeIcsText(summaryRaw)}`)
    if (slot.room?.trim()) {
      lines.push(`LOCATION:${escapeIcsText(slot.room.trim())}`)
    }
    if (slot.note?.trim()) {
      lines.push(`DESCRIPTION:${escapeIcsText(slot.note.trim())}`)
    }
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.map((line) => foldIcsLine(line)).join('\r\n') + '\r\n'
}
