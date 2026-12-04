/**
 * Thẻ "Tour 30 giây" ở góc phải dưới (chỉ Guest Mode). Thẻ không điều khiển app — nó chỉ
 * LẮNG NGHE: đường dẫn hiện tại, từ khóa trong Ctrl+K, trạng thái Focus Dock, rồi gửi tín hiệu
 * cho tourStore. Nút "Làm giúp tôi" thực hiện đúng thao tác đó cho người vội.
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Check, ChevronUp, ExternalLink, Minus, Compass, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { usePaletteStore } from '@/features/command-palette/paletteStore'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { SOURCE_URL, TOUR_STEPS, currentStep, tourDurationSeconds, type TourStepId } from './lib/tour'
import { useTourStore } from './tourStore'

/** Đẩy mọi tín hiệu liên quan vào tourStore. Luôn chạy, kể cả khi thẻ đang thu nhỏ. */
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

export function RecruiterTour() {
  useTourSignals()
  const tour = useTourStore((s) => s.tour)
  const start = useTourStore((s) => s.start)
  const dismiss = useTourStore((s) => s.dismiss)
  // Điện thoại: thẻ tour mở ra sẽ che gần hết màn hình -> bắt đầu ở dạng nút thu gọn, bấm mới mở
  const [minimized, setMinimized] = useState(() => window.matchMedia('(max-width: 639px)').matches)
  const navigate = useNavigate()

  const visible = tour.status !== 'dismissed'
  useEffect(() => {
    if (visible) start() // bắt đầu đếm giờ khi thẻ hiện ra lần đầu
  }, [visible, start])
  if (!visible) return null

  const step = currentStep(tour)
  const doneCount = tour.done.length

  const runAction = (id: TourStepId) => {
    if (id === 'search') usePaletteStore.getState().openWith('mang may tinh')
    else if (id === 'audio') useFocusStore.getState().setAudioOn(true)
    else if (id === 'reader') void navigate('/reader?note=note_ospf')
    else void navigate('/graph')
  }

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed bottom-[4.5rem] right-4 z-40 flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium shadow-soft animate-pop"
      >
        <Compass className="size-3.5 text-primary" aria-hidden />
        Tour 30 giây · {doneCount}/{TOUR_STEPS.length}
        <ChevronUp className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
    )
  }

  return (
    <section
      aria-label="Tour 30 giây cho nhà tuyển dụng"
      className="fixed bottom-[4.5rem] right-4 z-40 w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card shadow-soft animate-enter"
    >
      <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <p className="flex-1 text-sm font-semibold">
          Tour 30 giây <span className="font-normal text-muted-foreground">· {doneCount}/{TOUR_STEPS.length}</span>
        </p>
        <button type="button" onClick={() => setMinimized(true)} className="press-icon rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Thu nhỏ tour">
          <Minus className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={dismiss} className="press-icon rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Tắt tour">
          <X className="size-4" aria-hidden />
        </button>
      </header>

      {/* 4 đoạn tiến độ — đoạn vừa xong đổi màu mượt */}
      <div className="flex gap-1 px-4 pt-3" aria-hidden>
        {TOUR_STEPS.map((s) => (
          <span key={s.id} className={cn('h-1 flex-1 rounded-full transition-colors duration-300', tour.done.includes(s.id) ? 'bg-primary' : 'bg-secondary')} />
        ))}
      </div>

      {step ? (
        <div className="space-y-3 p-4">
          <ol className="space-y-1.5 text-sm">
            {TOUR_STEPS.map((s, i) => {
              const done = tour.done.includes(s.id)
              const isCurrent = s.id === step.id
              return (
                <li key={s.id} className={cn('flex items-center gap-2', done ? 'text-muted-foreground' : isCurrent ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                  <span
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-full border text-[11px] tabular-nums',
                      done ? 'animate-pop border-success bg-success/15 text-success' : isCurrent ? 'border-primary text-primary' : 'border-border',
                    )}
                  >
                    {done ? <Check className="size-3" aria-label="đã xong" /> : i + 1}
                  </span>
                  <span className={cn(done && 'line-through decoration-muted-foreground/50')}>{s.title}</span>
                </li>
              )
            })}
          </ol>
          <div key={step.id} className="animate-enter rounded-lg border border-border bg-background p-3">
            <p className="text-sm">{step.task}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{step.tech}</p>
            <button
              type="button"
              onClick={() => runAction(step.id)}
              className="mt-3 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              {step.actionLabel}
            </button>
          </div>
        </div>
      ) : (
        <FinishedPanel seconds={tourDurationSeconds(tour)} onAnalytics={() => void navigate('/analytics')} onClose={dismiss} />
      )}
    </section>
  )
}

function FinishedPanel({ seconds, onAnalytics, onClose }: { seconds: number | null; onAnalytics: () => void; onClose: () => void }) {
  return (
    <div className="space-y-3 p-4 animate-enter">
      <p className="text-sm">
        Xong cả 4 điểm nhấn{seconds !== null && <> trong <span className="font-semibold tabular-nums">{seconds} giây</span></>}.
      </p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Mọi thứ bạn vừa thấy chạy hoàn toàn trong trình duyệt (IndexedDB). Mã nguồn, kiến trúc và lý do của từng quyết định kỹ thuật nằm trên GitHub.
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={SOURCE_URL}
          target="_blank"
          rel="noreferrer"
          className="pressable flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          Xem mã nguồn <ExternalLink className="size-3.5" aria-hidden />
        </a>
        <button type="button" onClick={onAnalytics} className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-secondary">
          Xem Thống kê
        </button>
        <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground">
          Đóng
        </button>
      </div>
    </div>
  )
}
