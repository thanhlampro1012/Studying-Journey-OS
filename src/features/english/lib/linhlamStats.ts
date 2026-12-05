/**
 * Đọc tiến độ từ vựng của app LinhLamEnglish (CHỈ ĐỌC, không bao giờ ghi).
 *
 * Tại sao đọc được: StudyOS và LinhLamEnglish cùng nằm trên `thanhlampro1012.github.io` -> cùng origin
 * -> dùng chung localStorage. LinhLam lưu ảnh chụp dữ liệu ở khóa `linhlam_vocab_v5`.
 * Tại sao chỉ đọc: LinhLam có lịch ôn riêng (hộp kiểu Leitner) + đồng bộ Firebase. Một nguồn sự thật
 * cho mỗi loại dữ liệu -> không bao giờ có 2 lịch ôn tranh nhau sửa cùng một từ.
 *
 * Định dạng (theo mã nguồn LinhLam):
 * - `progress[cardId]` = mảng gói [box, due, seen, right, wrong, last, ...] cho từ trong bộ có sẵn.
 * - `mine[]` = bộ từ người dùng tự tạo, mỗi thẻ có `srs: { box, due, seen, last }`.
 * - `dailyDev[deviceId][YYYY-MM-DD]` = bộ đếm theo ngày giờ địa phương: r (lượt ôn), ok, bad, nw (từ mới), pron.
 * Thẻ đến hạn khi `seen > 0 && due <= now` (giống hàm `isDue` của LinhLam).
 */
import { z } from 'zod'
import { dayKey } from '@/features/analytics/lib/studyStats'

export const LINHLAM_STORE_KEY = 'linhlam_vocab_v5'
export const LINHLAM_DAYS = 14

const num = z.number().catch(0)
const SrsSchema = z.object({ due: num, seen: num, last: num }).partial()
const CardSchema = z.object({ srs: SrsSchema.optional() })
const SetSchema = z.object({ cards: z.array(z.unknown()).catch([]) })
const CounterSchema = z.object({ r: num, ok: num, bad: num, nw: num, pron: num }).partial()

/** Từng phần hỏng thì bỏ phần đó (`.catch`), không để một thẻ lạ làm mất cả bảng thống kê. */
const SnapshotSchema = z.object({
  v: z.literal(5),
  presetResetAt: num.optional(),
  progress: z.record(z.string(), z.array(z.unknown())).catch({}),
  mine: z.array(z.unknown()).catch([]),
  dailyDev: z.record(z.string(), z.record(z.string(), z.unknown()).catch({})).catch({}),
})

interface SrsLite {
  due: number
  seen: number
  last: number
}

export interface DayCount {
  day: string
  reviews: number
  newWords: number
}

export interface LinhLamStats {
  dueNow: number
  learned: number
  streak: number
  today: { reviews: number; correct: number; wrong: number; newWords: number }
  lastDays: DayCount[]
}

const asNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

function collectSrs(snap: z.infer<typeof SnapshotSchema>): SrsLite[] {
  const out: SrsLite[] = []
  const resetAt = snap.presetResetAt ?? 0
  for (const packed of Object.values(snap.progress)) {
    const p = { due: asNum(packed[1]), seen: asNum(packed[2]), last: asNum(packed[5]) }
    if (p.last >= resetAt) out.push(p) // LinhLam bỏ tiến độ cũ hơn lần "đặt lại bộ có sẵn"
  }
  for (const rawSet of snap.mine) {
    const set = SetSchema.safeParse(rawSet)
    if (!set.success) continue
    for (const rawCard of set.data.cards) {
      const card = CardSchema.safeParse(rawCard)
      if (card.success && card.data.srs) out.push({ due: card.data.srs.due ?? 0, seen: card.data.srs.seen ?? 0, last: card.data.srs.last ?? 0 })
    }
  }
  return out
}

/** Cộng bộ đếm một ngày của MỌI thiết bị (LinhLam chép cả thiết bị hiện tại vào `dailyDev`). */
function dayTotals(dailyDev: Record<string, Record<string, unknown>>, key: string) {
  const sum = { r: 0, ok: 0, bad: 0, nw: 0, pron: 0 }
  for (const days of Object.values(dailyDev)) {
    const c = CounterSchema.safeParse(days[key])
    if (!c.success) continue
    sum.r += c.data.r ?? 0
    sum.ok += c.data.ok ?? 0
    sum.bad += c.data.bad ?? 0
    sum.nw += c.data.nw ?? 0
    sum.pron += c.data.pron ?? 0
  }
  return sum
}

const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)

/** Chuỗi ngày học: hôm nay chưa học thì đếm từ hôm qua (giống `streak()` của LinhLam). */
function streakOf(dailyDev: Record<string, Record<string, unknown>>, now: Date): number {
  const active = (d: Date) => {
    const t = dayTotals(dailyDev, dayKey(d))
    return t.r > 0 || t.pron > 0
  }
  let cursor = active(now) ? now : shift(now, -1)
  let n = 0
  while (active(cursor) && n < 3650) {
    n++
    cursor = shift(cursor, -1)
  }
  return n
}

/** `raw` = chuỗi JSON trong localStorage. Không có / không đúng định dạng v5 -> null. */
export function parseLinhLamStats(raw: string | null, now: Date): LinhLamStats | null {
  if (!raw) return null
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return null
  }
  const parsed = SnapshotSchema.safeParse(json)
  if (!parsed.success) return null
  const snap = parsed.data
  const cards = collectSrs(snap)
  const nowMs = now.getTime()
  const today = dayTotals(snap.dailyDev, dayKey(now))
  const lastDays: DayCount[] = []
  for (let i = LINHLAM_DAYS - 1; i >= 0; i--) {
    const key = dayKey(shift(now, -i))
    const t = dayTotals(snap.dailyDev, key)
    lastDays.push({ day: key, reviews: t.r, newWords: t.nw })
  }
  return {
    dueNow: cards.filter((c) => c.seen > 0 && c.due <= nowMs).length,
    learned: cards.filter((c) => c.seen > 0).length,
    streak: streakOf(snap.dailyDev, now),
    today: { reviews: today.r, correct: today.ok, wrong: today.bad, newWords: today.nw },
    lastDays,
  }
}
