/**
 * Vẽ phiếu bé ngoan lên Canvas 2D (1200×675, vừa khung bài đăng). Tự vẽ thay vì chụp DOM: không thêm
 * thư viện, ảnh không phụ thuộc cửa sổ hay giao diện sáng tối, và luôn nét (vẽ ở scale 2).
 */
import { fitText, isGoodWeek, slipLines, type WrapupCard } from './wrapupCard'

export const WRAPUP_SIZE = { width: 1200, height: 675 } as const
export type SlipPaper = 'pink' | 'yellow' | 'green'

/** Ba màu giấy của phiếu bé ngoan hồi mẫu giáo. */
export const SLIP_PAPERS: Record<SlipPaper, { label: string; bg: string; edge: string }> = {
  pink: { label: 'Hồng', bg: '#fbdfe3', edge: '#c4202e' },
  yellow: { label: 'Vàng', bg: '#fdf0b8', edge: '#c4202e' },
  green: { label: 'Xanh', bg: '#d9efd8', edge: '#1c6b40' },
}
const INK = '#43349c'
const RED = '#c4202e'
const TEXT = '#232048'
const HAND = '"Playwrite VN", cursive'
const PRINT = '"Reddit Sans", "Segoe UI", system-ui, sans-serif'
const { width: W, height: H } = WRAPUP_SIZE

/** Canvas không tự tải font như trang web, phải gọi trước khi vẽ. */
export const loadSlipFonts = () => Promise.all([document.fonts.load(`40px ${HAND}`, 'Phiếu bé ngoan'), document.fonts.load(`700 20px ${PRINT}`, 'Thứ')])

export function renderWrapup(canvas: HTMLCanvasElement, card: WrapupCard, paper: SlipPaper, owner: string, scale = 2): void {
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(scale, scale)
  const { bg, edge } = SLIP_PAPERS[paper]
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  drawFrame(ctx, edge)
  const good = isGoodWeek(card)

  ctx.textAlign = 'center'
  ctx.fillStyle = edge
  ctx.font = `58px ${HAND}`
  ctx.fillText(good ? 'Phiếu bé ngoan' : 'Phiếu học tập', W / 2, 122)
  ctx.fillStyle = TEXT
  ctx.font = `500 21px ${PRINT}`
  ctx.fillText(`Tuần ${card.rangeLabel}`, W / 2, 192)
  if (owner) {
    ctx.fillStyle = INK
    ctx.font = `32px ${HAND}`
    ctx.fillText(fitText(`Tặng ${owner}`, 700, (s) => ctx.measureText(s).width), W / 2, 254)
  }
  drawDays(ctx, card, edge)

  ctx.textAlign = 'left'
  ctx.fillStyle = INK
  ctx.font = `25px ${HAND}`
  const lines = slipLines(card)
  const [top, step] = lines.length > 3 ? [476, 43] : [486, 48]
  // Bên phải chừa chỗ cho con dấu, bên trái chừa bông hoa ở góc
  const room = good ? 790 : W - 240
  lines.forEach((line, i) => ctx.fillText(fitText(line, room, (s) => ctx.measureText(s).width), 122, top + i * step))
  if (good) drawStamp(ctx, 1010, 520)
  ctx.textAlign = 'right'
  ctx.fillStyle = TEXT
  ctx.font = `600 16px ${PRINT}`
  ctx.fillText('StudyOS', W - 74, H - 62)
}

function drawFrame(ctx: CanvasRenderingContext2D, edge: string) {
  ctx.strokeStyle = edge
  ctx.lineWidth = 5
  ctx.strokeRect(28, 28, W - 56, H - 56)
  ctx.lineWidth = 1.5
  ctx.strokeRect(41, 41, W - 82, H - 82)
  for (const [x, y] of [[78, 78], [W - 78, 78], [78, H - 78], [W - 78, H - 78]] as const) {
    if (y > 400 && x > 400) continue // góc dưới phải dành cho tên app
    flower(ctx, x, y, 21, edge)
  }
}

function flower(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color
  for (let i = 0; i < 5; i++) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((i * 72 * Math.PI) / 180)
    ctx.beginPath()
    ctx.ellipse(0, -size * 0.52, size * 0.33, size * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(x, y, size * 0.24, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, size * 0.12, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

/** Bảy ô trong tuần: ngày có học được dán một bông hoa, bên dưới ghi học bao lâu. */
function drawDays(ctx: CanvasRenderingContext2D, card: WrapupCard, edge: string) {
  const step = 142
  const left = W / 2 - step * 3
  ctx.textAlign = 'center'
  card.days.forEach((d, i) => {
    const x = left + i * step
    const y = 338
    ctx.beginPath()
    ctx.arc(x, y, 45, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.fill()
    ctx.setLineDash(d.minutes ? [] : [4, 6])
    ctx.strokeStyle = edge
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.setLineDash([])
    if (d.minutes) flower(ctx, x, y, 40, RED)
    ctx.fillStyle = TEXT
    ctx.font = `700 18px ${PRINT}`
    ctx.fillText(d.label, x, y + 72)
    if (d.minutes) {
      ctx.font = `500 16px ${PRINT}`
      ctx.fillText(d.minutes >= 60 ? `${Math.floor(d.minutes / 60)}h${d.minutes % 60 ? String(d.minutes % 60).padStart(2, '0') : ''}` : `${d.minutes} phút`, x, y + 94)
    }
  })
}

/** Con dấu tròn đóng hơi lệch tay. */
function drawStamp(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.2)
  ctx.globalAlpha = 0.88
  ctx.strokeStyle = RED
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(0, 0, 66, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.arc(0, 0, 57, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = RED
  ctx.textAlign = 'center'
  ctx.font = `27px ${HAND}`
  ctx.fillText('Ngoan', 0, 8)
  ctx.restore()
}
