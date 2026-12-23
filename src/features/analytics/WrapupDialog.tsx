/** Xem trước và tải phiếu bé ngoan của tuần. Chọn tuần và màu giấy, mỗi lần đổi là vẽ lại Canvas (vài ms). */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from '@/components/Dialog'
import { button } from '@/components/paper'
import { useProfile } from '@/features/subjects/useSubjects'
import { cn } from '@/lib/cn'
import { SLIP_PAPERS, WRAPUP_SIZE, loadSlipFonts, renderWrapup, type SlipPaper } from './lib/drawWrapup'
import { GOOD_WEEK_DAYS, buildWrapupCard, isGoodWeek, slipLines, wrapupFileName, type WrapupInput } from './lib/wrapupCard'

export function WrapupDialog({ input, onClose }: { input: WrapupInput; onClose: () => void }) {
  const owner = useProfile().data?.displayName ?? ''
  const [paper, setPaper] = useState<SlipPaper>('pink')
  const [weekOffset, setWeekOffset] = useState<0 | -1>(0)
  const [status, setStatus] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const card = useMemo(() => buildWrapupCard(input, new Date(), weekOffset), [input, weekOffset])

  useEffect(() => {
    let cancelled = false
    const draw = () => {
      if (!cancelled && canvasRef.current) renderWrapup(canvasRef.current, card, paper, owner)
    }
    // Font lỗi thì vẫn vẽ bằng font máy
    void loadSlipFonts().then(draw, draw)
    return () => {
      cancelled = true
    }
  }, [card, paper, owner])

  // Lưu ý: canvas.toBlob() trả về undefined (kết quả đến qua callback) -> không dùng `??` để bắt lỗi
  const toBlob = () =>
    new Promise<Blob>((resolve, reject) => {
      const canvas = canvasRef.current
      if (!canvas) return reject(new Error('Chưa vẽ xong'))
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không tạo được ảnh'))), 'image/png')
    })

  const download = async () => {
    try {
      const url = URL.createObjectURL(await toBlob())
      Object.assign(document.createElement('a'), { href: url, download: wrapupFileName(card) }).click()
      URL.revokeObjectURL(url)
      setStatus(`Đã tải ${wrapupFileName(card)}`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Không tạo được ảnh')
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob() })])
      setStatus('Đã chép ảnh, dán vào chỗ nào cũng được.')
    } catch {
      setStatus('Trình duyệt không cho chép ảnh, bạn bấm “Tải ảnh” nhé.')
    }
  }

  return (
    <Dialog title={isGoodWeek(card) ? 'Phiếu bé ngoan' : 'Phiếu học tập'} onClose={onClose} className="max-w-3xl">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <Choices label="Tuần" value={weekOffset} options={[{ value: 0, label: 'Tuần này' }, { value: -1, label: 'Tuần trước' }]} onChange={setWeekOffset} />
          <Choices label="Màu giấy" value={paper} options={(Object.keys(SLIP_PAPERS) as SlipPaper[]).map((value) => ({ value, label: SLIP_PAPERS[value].label }))} onChange={setPaper} />
        </div>
        <canvas ref={canvasRef} role="img" aria-label={`Phiếu tuần ${card.rangeLabel}. ${slipLines(card).join(' ')}`} className="block h-auto w-full shadow-sheet" style={{ aspectRatio: `${WRAPUP_SIZE.width} / ${WRAPUP_SIZE.height}` }} />
        <footer className="flex flex-wrap items-center gap-2">
          <p role="status" className="mr-auto text-sm text-muted-foreground">
            {status ?? (isGoodWeek(card) ? '' : `Học đủ ${GOOD_WEEK_DAYS} ngày trong tuần thì được phiếu bé ngoan, còn ${GOOD_WEEK_DAYS - card.activeDays} ngày nữa.`)}
          </p>
          <button type="button" onClick={() => void copy()} className={button.plain}>Chép ảnh</button>
          <button type="button" onClick={() => void download()} className={button.main}>Tải ảnh</button>
        </footer>
      </div>
    </Dialog>
  )
}

function Choices<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex items-center gap-4">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label key={String(o.value)} className={cn('flex min-h-9 cursor-pointer items-center gap-2', o.value === value && 'font-semibold')}>
          <input type="radio" name={label} checked={o.value === value} onChange={() => onChange(o.value)} /> {o.label}
        </label>
      ))}
    </fieldset>
  )
}
