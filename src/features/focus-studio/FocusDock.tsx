/**
 * Thanh Focus Dock ở đáy AppShell. Chỉ là "mặt hiển thị": state thật nằm trong focusStore
 * và audioEngine (singleton), nên dù component này có bị unmount thì đồng hồ và âm thanh
 * vẫn chạy tiếp.
 */
import { Link } from 'react-router'
import { Check, Headphones, Maximize2, Minimize2, MonitorSmartphone, Pause, Play, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getDeviceId } from '@/lib/deviceId'
import { useFocusStore } from './focusStore'
import { presetIcon } from './presets'
import { useClock } from './useClock'
import { usePresets } from './usePresets'

const iconButton =
  'grid size-9 place-items-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-40'

export function FocusDock() {
  const { text, progress, timer } = useClock()
  const presets = usePresets()
  const s = useFocusStore()
  const isBreak = timer.status !== 'idle' && timer.phase === 'break'
  const label =
    timer.status === 'idle'
      ? s.config.mode === 'flowtime'
        ? 'Flowtime'
        : `Pomodoro ${s.config.focusMinutes}/${s.config.breakMinutes}`
      : isBreak
        ? 'Đang nghỉ'
        : timer.status === 'paused'
          ? 'Tạm dừng'
          : (s.activePresetName ?? 'Đang tập trung')
  // Realtime Pomodoro: phiên do thiết bị khác bấm Start (máy đó sẽ ghi nhật ký)
  const fromOtherDevice = timer.status !== 'idle' && s.owner !== null && s.owner !== getDeviceId()

  return (
    <footer className="relative shrink-0 border-t border-border bg-card" aria-label="Focus Dock">
      <div
        className={cn('absolute inset-x-0 top-0 h-0.5 origin-left', isBreak ? 'bg-success' : 'bg-primary')}
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden
      />
      <div className="flex min-h-14 flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3">
        <div className="hidden items-center gap-1 sm:flex" role="group" aria-label="Preset học tập">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              title={`${p.name} · ${p.pomodoroMinutes}/${p.breakMinutes} phút`}
              onClick={() => s.applyPreset(p)}
              className={cn(
                'press-icon rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground',
                s.activePresetId === p.id && 'bg-secondary text-primary',
              )}
            >
              <PresetGlyph id={p.id} />
              <span className="sr-only">{p.name}</span>
            </button>
          ))}
        </div>

        <div className="mx-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <div className="text-right">
            <p className="flex items-center justify-end gap-1 text-[11px] leading-none text-muted-foreground">
              {fromOtherDevice && (
                <MonitorSmartphone className="size-3 text-primary" aria-label="Đồng bộ từ thiết bị khác" role="img" />
              )}
              {label}
            </p>
            <p className="font-mono text-xl font-semibold tabular-nums" aria-live="off">
              {text}
            </p>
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
            <span className="text-xs text-muted-foreground">Nhật ký đang mở ở tab khác</span>
          ) : (
            <button
              type="button"
              onClick={s.start}
              className="flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Play className="size-4" aria-hidden /> Bắt đầu
            </button>
          )}
          {(timer.status === 'running' || timer.status === 'paused') && (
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

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => s.setAudioOn(!s.audioOn)}
            className={cn(iconButton, s.audioOn && 'bg-primary/15 text-primary')}
            aria-pressed={s.audioOn}
            aria-label={s.audioOn ? 'Tắt âm thanh tập trung' : 'Bật âm thanh tập trung'}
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
            className="hidden w-20 accent-[var(--primary)] md:block"
            aria-label="Âm lượng tổng"
          />
          <Link to="/focus" className={iconButton} aria-label="Mở Focus Studio">
            <SlidersHorizontal className="size-5" />
          </Link>
          <button
            type="button"
            onClick={() => s.setZenMode(!s.zenMode)}
            className={iconButton}
            aria-pressed={s.zenMode}
            aria-label={s.zenMode ? 'Thoát Zen Mode' : 'Bật Zen Mode'}
          >
            {s.zenMode ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
          </button>
        </div>
      </div>
    </footer>
  )
}

function PresetGlyph({ id }: { id: string }) {
  const Icon = presetIcon(id)
  // oxlint-disable-next-line react/static-components -- presetIcon trả về component có sẵn trong bảng tra, không tạo mới mỗi lần render
  return <Icon className="size-4" aria-hidden />
}
