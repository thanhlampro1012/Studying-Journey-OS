/**
 * Thước giờ ở đáy AppShell: một cây thước gỗ, mỗi vạch là một phút, đầu bút chì trượt theo thời gian đã học.
 * Chỉ là "mặt hiển thị": state thật nằm trong focusStore và audioEngine (singleton), nên dù component này
 * có bị unmount thì đồng hồ và âm thanh vẫn chạy tiếp.
 */
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { Check, Headphones, Maximize2, Minimize2, MonitorSmartphone, Pause, Play, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getDeviceId } from '@/lib/deviceId'
import { useSubjects } from '@/features/subjects/useSubjects'
import { useFocusStore } from './focusStore'
import { useClock } from './useClock'

const iconButton = 'grid size-10 place-items-center rounded-md hover:bg-black/10 disabled:opacity-40 dark:hover:bg-white/10'

export function FocusDock() {
  const { text, progress, elapsedMinutes, timer } = useClock()
  const s = useFocusStore()
  const isBreak = timer.status !== 'idle' && timer.phase === 'break'
  const flow = timer.status === 'idle' ? s.config.mode === 'flowtime' : timer.plannedMs === 0
  const label =
    timer.status === 'idle'
      ? flow
        ? 'Học tới lúc muốn nghỉ'
        : `Học ${s.config.focusMinutes} phút, nghỉ ${s.config.breakMinutes}`
      : isBreak
        ? 'Ra chơi'
        : timer.status === 'paused'
          ? 'Tạm dừng'
          : (s.activePresetName ?? 'Đang học')
  // Phiên do thiết bị khác bấm Bắt đầu (máy đó sẽ ghi nhật ký)
  const fromOtherDevice = timer.status !== 'idle' && s.owner !== null && s.owner !== getDeviceId()
  const active = timer.status === 'running' || timer.status === 'paused'
  const minutes = flow ? 60 : timer.status === 'idle' ? s.config.focusMinutes : Math.max(1, Math.round(timer.plannedMs / 60_000))
  const position = flow ? (elapsedMinutes % 60) / 60 : progress

  return (
    <footer className="relative shrink-0 border-t-2 border-wood-edge bg-wood text-wood-ink" aria-label="Thước giờ">
      <Ruler minutes={minutes} position={position} moving={timer.status !== 'idle'} resting={isBreak} />
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 px-2 pb-1 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-4">
        <SubjectPicker locked={active} />

        <div className="flex min-w-0 flex-wrap items-center gap-x-2 sm:gap-x-3">
          <div className="text-right">
            <p className="flex items-center justify-end gap-1 text-xs leading-tight">
              {fromOtherDevice && <MonitorSmartphone className="size-3.5" aria-label="Đồng bộ từ thiết bị khác" role="img" />}
              {label}
            </p>
            <p className="text-2xl font-bold leading-none tabular-nums" aria-live="off">{text}</p>
          </div>
          {timer.status === 'running' ? (
            <button type="button" className={iconButton} onClick={s.pause} aria-label="Tạm dừng">
              <Pause className="size-5" />
            </button>
          ) : timer.status === 'paused' ? (
            <button type="button" className={iconButton} onClick={s.resume} aria-label="Tiếp tục">
              <Play className="size-5" />
            </button>
          ) : timer.status === 'finished' && s.pendingLog ? (
            <span className="text-xs">Nhật ký đang mở ở tab khác</span>
          ) : (
            <button type="button" onClick={s.start} className="flex min-h-10 items-center gap-1.5 rounded-md bg-wood-ink px-4 text-sm font-bold text-wood hover:brightness-125 dark:hover:brightness-95">
              Bắt đầu
            </button>
          )}
          {active && (
            <>
              {!isBreak && (
                <button type="button" className={iconButton} onClick={s.finish} aria-label="Kết thúc & ghi nhật ký">
                  <Check className="size-5" />
                </button>
              )}
              <button type="button" className={iconButton} onClick={s.cancel} aria-label="Hủy phiên">
                <X className="size-5" />
              </button>
            </>
          )}
        </div>

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => s.setAudioOn(!s.audioOn)}
            className={cn(iconButton, s.audioOn && 'bg-wood-ink text-wood hover:bg-wood-ink dark:hover:bg-wood-ink')}
            aria-pressed={s.audioOn}
            aria-label={s.audioOn ? 'Tắt âm thanh nền' : 'Bật âm thanh nền'}
          >
            <Headphones className="size-5" />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={s.masterVolume}
            onChange={(e) => s.setMasterVolume(Number(e.target.value))}
            className="mx-2 hidden w-20 accent-[var(--wood-ink)] lg:block"
            aria-label="Âm lượng tổng"
          />
          <Link to="/focus" className={cn(iconButton, 'hidden sm:grid')} aria-label="Mở trang Giờ tự học">
            <SlidersHorizontal className="size-5" />
          </Link>
          <button
            type="button"
            onClick={() => s.setZenMode(!s.zenMode)}
            className={iconButton}
            aria-pressed={s.zenMode}
            aria-label={s.zenMode ? 'Hiện lại mục lục' : 'Ẩn mục lục cho đỡ rối'}
          >
            {s.zenMode ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
          </button>
        </div>
      </div>
    </footer>
  )
}

function Ruler({ minutes, position, moving, resting }: { minutes: number; position: number; moving: boolean; resting: boolean }) {
  const step = minutes > 60 ? 10 : minutes < 10 ? 1 : 5
  const marks = Array.from({ length: Math.floor(minutes / step) + 1 }, (_, i) => i * step)
  return (
    <div className="mx-3 select-none sm:mx-5" aria-hidden>
      <div className="ruler relative h-6" style={{ '--n': minutes } as CSSProperties}>
        <span className={cn('absolute left-0 top-0 h-[3px] w-full origin-left', resting ? 'bg-success' : 'bg-destructive')} style={{ transform: `scaleX(${position})` }} />
        {marks.map((m) => (
          <span key={m} className={cn('absolute top-2.5 text-[0.7rem] font-semibold leading-none', m === 0 ? 'left-1' : '-translate-x-1/2', m === minutes && 'max-sm:hidden')} style={m === 0 ? undefined : { left: `${(m / minutes) * 100}%` }}>
            {m}
          </span>
        ))}
        {/* Đầu bút chì: chỉ đúng phút đang học */}
        <svg viewBox="0 0 14 22" className={cn('absolute -top-3.5 h-[22px] w-3.5 -translate-x-1/2 transition-opacity', moving ? 'opacity-100' : 'opacity-0')} style={{ left: `${position * 100}%` }}>
          <path d="M2 0h10v11L7 22 2 11Z" fill="#e8b33d" stroke="#3a270a" strokeWidth="1" />
          <path d="M2 11h10L7 22Z" fill="#f6e3c0" stroke="#3a270a" strokeWidth="1" />
          <path d="M5.2 18h3.6L7 22Z" fill="#3a270a" />
        </svg>
      </div>
    </div>
  )
}

/** Chọn môn cho tiết học ngay trên thước, để số phút học được tính đúng môn. */
function SubjectPicker({ locked }: { locked: boolean }) {
  const subjects = useSubjects()
  const subjectId = useFocusStore((s) => s.subjectId)
  const setSubject = useFocusStore((s) => s.setSubject)
  if (!subjects.data?.length) return <span className="max-sm:hidden" />
  return (
    <label className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
      <span className="hidden shrink-0 text-xs lg:inline">Học môn</span>
      <select
        value={subjectId ?? ''}
        disabled={locked}
        aria-label="Môn đang học"
        onChange={(e) => setSubject(e.target.value || null)}
        className="min-h-9 w-full min-w-0 max-w-52 truncate rounded-md border border-wood-edge bg-card px-2 text-card-foreground disabled:opacity-70"
      >
        <option value="">Chưa chọn</option>
        {subjects.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label>
  )
}
