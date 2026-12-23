/**
 * Tờ giấy nhớ "Đi một vòng 30 giây" ở góc trái dưới, chỉ có trong sổ mẫu. Tờ giấy không điều khiển app,
 * nó nghe đường dẫn, từ khoá tìm kiếm và trạng thái cây thước rồi tự gạch việc đã làm.
 */
import { useEffect } from 'react'
import { useLocation, useMatch, useNavigate } from 'react-router'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { usePaletteStore } from '@/features/command-palette/paletteStore'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { SOURCE_URL, TOUR_STEPS, currentStep, tourDurationSeconds, type TourStepId } from './lib/tour'
import { useTourStore } from './tourStore'

/** Đẩy mọi tín hiệu liên quan vào tourStore. Luôn chạy, kể cả khi tờ giấy đang thu nhỏ. */
function useTourSignals() {
  const signal = useTourStore((s) => s.signal)
  const { pathname } = useLocation()
  const lastQuery = usePaletteStore((s) => s.lastQuery)
  const audioOn = useFocusStore((s) => s.audioOn)
  const running = useFocusStore((s) => s.timer.status === 'running')

  useEffect(() => signal({ type: 'route', path: pathname }), [pathname, signal])
  useEffect(() => signal({ type: 'search', query: lastQuery }), [lastQuery, signal])
  useEffect(() => signal({ type: 'audio', on: audioOn }), [audioOn, signal])
  useEffect(() => signal({ type: 'timer', running }), [running, signal])
}

const note = 'fixed left-4 z-30 bg-[#fdeea0] text-[#3a3208] shadow-soft md:left-60 print:hidden'
const inkButton = 'inline-flex min-h-9 items-center rounded-[3px] bg-[#3a3208] px-3 text-sm font-semibold text-[#fdeea0] hover:brightness-125'

export function RecruiterTour() {
  useTourSignals()
  const { tour, open, setOpen, start, dismiss } = useTourStore()
  const navigate = useNavigate()
  // Đang làm bài thi thì cất tờ giấy đi, nó che phiếu trả lời trên điện thoại
  const taking = useMatch('/exam/:bankId') !== null

  const visible = tour.status !== 'dismissed' && !taking
  useEffect(() => {
    if (visible && open) start() // đếm giờ từ lúc mở tờ giấy
  }, [visible, open, start])
  if (!visible) return null

  const step = currentStep(tour)
  const seconds = tourDurationSeconds(tour)

  const runAction = (id: TourStepId) => {
    if (id === 'search') usePaletteStore.getState().openWith('mang may tinh')
    else if (id === 'audio') useFocusStore.getState().setAudioOn(true)
    else if (id === 'reader') void navigate('/reader?note=note_ospf')
    else void navigate('/graph')
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn(note, 'animate-pop bottom-24 max-w-[calc(100vw-2rem)] rounded-[2px] px-3 py-2 text-sm font-semibold')}>
        Đi một vòng 30 giây <span className="font-normal tabular-nums">({tour.done.length}/{TOUR_STEPS.length})</span>
      </button>
    )
  }

  return (
    <section aria-label="Đi một vòng 30 giây" className={cn(note, 'animate-enter bottom-24 w-80 max-w-[calc(100vw-2rem)] rounded-[2px] px-4 pb-4 pt-3')}>
      <span className="absolute -top-2 left-1/2 h-4 w-20 -translate-x-1/2 -rotate-1 bg-white/60 shadow-sm" aria-hidden />
      <header className="flex items-center justify-between">
        <h2 className="hand text-lg">{step ? 'Thử bốn việc này' : 'Xong cả bốn việc'}</h2>
        <button type="button" onClick={dismiss} className="press-icon -mr-2 grid size-9 place-items-center rounded-md hover:bg-black/10" aria-label="Gỡ tờ giấy nhớ">
          <X className="size-4" aria-hidden />
        </button>
      </header>
      <ol className="mt-1 space-y-1 text-sm">
        {TOUR_STEPS.map((s) => {
          const done = tour.done.includes(s.id)
          return (
            <li key={s.id}>
              <span className={cn(done && 'line-through opacity-70', s.id === step?.id && 'font-bold')}>{s.title}</span>
              {done && <span className="sr-only"> đã xong</span>}
              {s.id === step?.id && (
                <div className="animate-enter pb-2 pt-0.5">
                  <p>{s.task}</p>
                  <button type="button" onClick={() => runAction(s.id)} className={cn(inkButton, 'mt-2')}>{s.actionLabel}</button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {step ? (
        <button type="button" onClick={() => setOpen(false)} className="mt-2 text-sm underline underline-offset-4">Thu nhỏ</button>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <p>{seconds !== null && `Bạn làm hết ${seconds} giây. `}Sổ của bạn nằm ngay trong trình duyệt này, không cần tài khoản.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={() => void navigate('/analytics')} className={inkButton}>Xem Thống kê</button>
            <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-4">Xem mã nguồn</a>
          </div>
        </div>
      )}
    </section>
  )
}
