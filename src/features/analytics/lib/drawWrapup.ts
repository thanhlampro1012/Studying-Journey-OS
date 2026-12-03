/**
 * Vẽ ảnh "Tổng kết tuần" lên Canvas 2D (1200×675, tỉ lệ 16:9 để đăng mạng xã hội).
 * Tự vẽ thay vì "chụp DOM" (html2canvas): không thêm thư viện, ảnh không phụ thuộc kích thước
 * cửa sổ hay biến CSS, và luôn nét (vẽ ở scale 2). Màu theo GitHub Dark Dimmed / GitHub Light.
 */
import { WEEKDAY_LABELS, fitText, formatDuration, type WrapupCard } from './wrapupCard'

export const WRAPUP_SIZE = { width: 1200, height: 675 } as const
export type WrapupTheme = 'dark' | 'light'

const PALETTES = {
  dark: { bg: '#22272e', card: '#2d333b', border: '#444c56', fg: '#adbac7', strong: '#cdd9e5', muted: '#768390', accent: '#539bf5', accentSoft: '#96d0ff', success: '#57ab5a', danger: '#e5534b' },
  light: { bg: '#ffffff', card: '#f6f8fa', border: '#d1d9e0', fg: '#1f2328', strong: '#1f2328', muted: '#59636e', accent: '#0969da', accentSoft: '#54aeff', success: '#1a7f37', danger: '#cf222e' },
} as const
type Palette = (typeof PALETTES)[WrapupTheme]

const FONT = '"Segoe UI Variable Display", "Segoe UI", Inter, system-ui, sans-serif'
const PAD = 56
const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}`
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`

/** Vẽ toàn bộ thẻ. Canvas được đặt lại kích thước theo `scale` (2 = nét trên màn hình HiDPI). */
export function renderWrapup(canvas: HTMLCanvasElement, card: WrapupCard, theme: WrapupTheme, scale = 2): void {
  canvas.width = WRAPUP_SIZE.width * scale
  canvas.height = WRAPUP_SIZE.height * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(scale, scale)
  const p = PALETTES[theme]
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, WRAPUP_SIZE.width, WRAPUP_SIZE.height)
  drawHeader(ctx, p, card)
  drawHero(ctx, p, card)
  drawChart(ctx, p, card)
  drawTiles(ctx, p, card)
  ctx.font = font(400, 15)
  ctx.fillStyle = p.muted
  ctx.textAlign = 'left'
  ctx.fillText('StudyOS · dữ liệu tính ngay trên máy, không gửi đi đâu', PAD, 644)
}

function drawHeader(ctx: CanvasRenderingContext2D, p: Palette, card: WrapupCard) {
  // Logo: quyển sách mở như favicon, thu nhỏ
  const x = PAD
  const y = 46
  ctx.fillStyle = p.accent
  ctx.beginPath()
  ctx.roundRect(x, y, 15, 30, [4, 0, 0, 4])
  ctx.fill()
  ctx.fillStyle = p.accentSoft
  ctx.beginPath()
  ctx.roundRect(x + 17, y, 15, 30, [0, 4, 4, 0])
  ctx.fill()

  ctx.textAlign = 'left'
  ctx.font = font(600, 22)
  ctx.fillStyle = p.strong
  ctx.fillText('StudyOS', x + 46, 70)
  const w = ctx.measureText('StudyOS').width
  ctx.font = font(400, 22)
  ctx.fillStyle = p.muted
  ctx.fillText('·  Tổng kết tuần', x + 46 + w + 10, 70)

  ctx.textAlign = 'right'
  ctx.font = font(500, 20)
  ctx.fillText(card.rangeLabel, WRAPUP_SIZE.width - PAD, 70)
}

function drawHero(ctx: CanvasRenderingContext2D, p: Palette, card: WrapupCard) {
  ctx.textAlign = 'left'
  ctx.font = font(400, 19)
  ctx.fillStyle = p.muted
  ctx.fillText('Thời gian tập trung', PAD, 150)
  ctx.font = font(700, 76)
  ctx.fillStyle = p.strong
  ctx.fillText(card.totalMinutes === 0 ? '0 giờ' : formatDuration(card.totalMinutes), PAD - 3, 228)

  ctx.font = font(500, 19)
  if (card.deltaPct === null) {
    ctx.fillStyle = p.muted
    ctx.fillText('Tuần trước chưa có phiên tập trung nào', PAD, 272)
  } else {
    const up = card.deltaPct >= 0
    ctx.fillStyle = card.deltaPct === 0 ? p.muted : up ? p.success : p.danger
    ctx.fillText(`${up ? '▲ +' : '▼ '}${card.deltaPct}% so với tuần trước`, PAD, 272)
  }
}

function drawChart(ctx: CanvasRenderingContext2D, p: Palette, card: WrapupCard) {
  const left = 600
  const right = WRAPUP_SIZE.width - PAD
  const base = 296
  const maxH = 150
  const gap = 16
  const barW = (right - left - gap * (WEEKDAY_LABELS.length - 1)) / WEEKDAY_LABELS.length
  const max = Math.max(1, ...card.days.map((d) => d.minutes))
  const best = card.days.reduce((b, d, i) => (d.minutes > (card.days[b]?.minutes ?? 0) ? i : b), 0)

  card.days.forEach((d, i) => {
    const x = left + i * (barW + gap)
    const h = d.minutes > 0 ? Math.max(6, (d.minutes / max) * maxH) : 4
    ctx.globalAlpha = d.minutes === 0 ? 1 : i === best ? 1 : 0.55
    ctx.fillStyle = d.minutes === 0 ? p.border : p.accent
    ctx.beginPath()
    ctx.roundRect(x, base - h, barW, h, [6, 6, 2, 2])
    ctx.fill()
    ctx.globalAlpha = 1

    ctx.textAlign = 'center'
    if (d.minutes > 0) {
      ctx.font = font(500, 15)
      ctx.fillStyle = i === best ? p.strong : p.muted
      ctx.fillText(d.minutes >= 60 ? `${String(Math.round(d.minutes / 6) / 10).replace('.', ',')}h` : `${d.minutes}p`, x + barW / 2, base - h - 10)
    }
    ctx.font = font(500, 16)
    ctx.fillStyle = p.muted
    ctx.fillText(d.label, x + barW / 2, base + 28)
  })
}

interface Tile {
  label: string
  value: string
  sub?: string
  dot?: string
  span?: number
}

function drawTiles(ctx: CanvasRenderingContext2D, p: Palette, card: WrapupCard) {
  const top = card.topSubject
  const rows: Tile[][] = [
    [
      top
        ? { label: 'Môn học nhiều nhất', value: top.name, dot: top.colorHex, sub: `${formatDuration(top.minutes)} · ${Math.round(top.share * 100)}% thời gian`, span: 2 }
        : { label: 'Môn học nhiều nhất', value: '—', sub: 'Chưa có phiên gắn với môn học', span: 2 },
      { label: 'Khung giờ hiệu quả', value: card.peakWindow ? `${hh(card.peakWindow.from)}–${hh(card.peakWindow.to)}` : '—' },
      { label: 'Số ngày có học', value: `${card.activeDays}/7 ngày` },
    ],
    [
      { label: 'Thẻ đã ôn', value: String(card.cardsReviewed) },
      { label: 'Đề thi thử', value: String(card.exams), sub: card.avgScore === null ? undefined : `điểm TB ${card.avgScore}%` },
      { label: 'Lỗi sai mới ghi lại', value: String(card.newMistakes), sub: `${card.masteredMistakes} lỗi đã thành thạo` },
      { label: 'Bài thuật toán AC', value: String(card.solved) },
    ],
  ]
  const cols = 4
  const gap = 16
  const colW = (WRAPUP_SIZE.width - PAD * 2 - gap * (cols - 1)) / cols
  const tileH = 112
  rows.forEach((row, r) => {
    const y = 356 + r * (tileH + gap)
    let col = 0
    for (const t of row) {
      const span = t.span ?? 1
      const x = PAD + col * (colW + gap)
      const w = colW * span + gap * (span - 1)
      drawTile(ctx, p, t, x, y, w, tileH)
      col += span
    }
  })
}

function drawTile(ctx: CanvasRenderingContext2D, p: Palette, t: Tile, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = p.card
  ctx.strokeStyle = p.border
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 12)
  ctx.fill()
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = font(400, 16)
  ctx.fillStyle = p.muted
  ctx.fillText(t.label, x + 20, y + 32)

  let vx = x + 20
  if (t.dot) {
    ctx.fillStyle = t.dot
    ctx.beginPath()
    ctx.arc(vx + 6, y + 63, 6, 0, Math.PI * 2)
    ctx.fill()
    vx += 22
  }
  ctx.font = font(600, 28)
  ctx.fillStyle = p.strong
  ctx.fillText(fitText(t.value, x + w - 20 - vx, (s) => ctx.measureText(s).width), vx, y + 73)
  if (t.sub) {
    ctx.font = font(400, 15)
    ctx.fillStyle = p.muted
    ctx.fillText(fitText(t.sub, w - 40, (s) => ctx.measureText(s).width), x + 20, y + 98)
  }
}
