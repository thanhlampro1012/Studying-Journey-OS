/** Giờ tự học: chọn nhịp học và nghỉ, chọn tiếng nền, xem lại các buổi vừa học. */
import type { CSSProperties } from 'react'
import { PageTitle, Sheet } from '@/components/paper'
import { cn } from '@/lib/cn'
import { AudioMixer } from './AudioMixer'
import { useFocusStore } from './focusStore'
import { MINUTE_LIMITS, TIMER_PATTERNS } from './presets'
import { RecentSessions } from './RecentSessions'
import { useRecentFocusSessions } from './useFocusSessions'
import { usePresets } from './usePresets'

export function FocusStudioPage() {
  const presets = usePresets()
  const recent = useRecentFocusSessions(1)
  const { config, activePresetId, timer } = useFocusStore()
  const { setConfig, applyPreset } = useFocusStore.getState()
  const locked = timer.status !== 'idle' // không đổi nhịp giữa buổi
  const lastNext = recent.data?.[0]?.microLogNext
  const flow = config.mode === 'flowtime'
  const isPattern = (focus: number, rest: number) => !flow && !activePresetId && config.focusMinutes === focus && config.breakMinutes === rest

  return (
    <div className="@container mx-auto max-w-5xl">
      <PageTitle note="Chọn nhịp, rồi bấm Bắt đầu trên cây thước ở dưới. Sang trang khác thì giờ và tiếng vẫn chạy.">Giờ tự học</PageTitle>

      {lastNext && (
        <div className="ruled mb-6 border-l-2 border-margin-line bg-card pl-5 pr-4 shadow-sheet">
          <p className="text-sm leading-9 text-muted-foreground">Buổi trước bạn hẹn làm tiếp:</p>
          <p className="hand text-lg leading-9 text-primary [overflow-wrap:anywhere]">{lastNext}</p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 @2xl:grid-cols-2">
        <Sheet className="p-5" aria-labelledby="timer-title">
          <h2 id="timer-title" className="text-lg font-bold">Nhịp học</h2>
          {locked && <p className="mt-1 text-sm text-muted-foreground">Đang giữa buổi. Kết thúc hoặc hủy trên thước rồi mới đổi nhịp được.</p>}
          <fieldset disabled={locked} className="mt-3 disabled:opacity-60">
            <legend className="sr-only">Chọn nhịp học</legend>
            {TIMER_PATTERNS.map((p) => (
              <Rhythm key={p.focus} focus={p.focus} rest={p.rest} checked={isPattern(p.focus, p.rest)} onPick={() => setConfig({ mode: 'pomodoro', focusMinutes: p.focus, breakMinutes: p.rest })} />
            ))}
            {presets.map((p) => (
              <Rhythm key={p.id} name={p.name} focus={p.pomodoroMinutes} rest={p.breakMinutes} checked={activePresetId === p.id} onPick={() => applyPreset(p)} />
            ))}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-border py-2">
              <input type="radio" name="rhythm" checked={flow} onChange={() => setConfig({ mode: 'flowtime' })} />
              <span className="text-sm"><strong>Đếm xuôi</strong>, học tới lúc muốn nghỉ</span>
            </label>
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
              Tự đặt: học
              <MinuteInput label="Số phút học" value={config.focusMinutes} limits={MINUTE_LIMITS.focus} onChange={(focusMinutes) => setConfig({ mode: 'pomodoro', focusMinutes })} />
              phút, nghỉ
              <MinuteInput label="Số phút nghỉ" value={config.breakMinutes} limits={MINUTE_LIMITS.rest} onChange={(breakMinutes) => setConfig({ mode: 'pomodoro', breakMinutes })} />
              phút
            </div>
          </fieldset>
        </Sheet>
        <AudioMixer />
      </div>
      <RecentSessions />
    </div>
  )
}

/** Một nhịp: tên, số phút và một khúc thước dài ngắn đúng tỉ lệ (gỗ là học, xanh là ra chơi). */
function Rhythm({ name, focus, rest, checked, onPick }: { name?: string; focus: number; rest: number; checked: boolean; onPick: () => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-border py-2 first-of-type:border-t-0">
      <input type="radio" name="rhythm" checked={checked} onChange={onPick} />
      <span className="w-[min(11rem,65%)] shrink-0 text-sm sm:w-52">
        {name && <strong>{name}, </strong>}
        {name ? `${focus} phút` : <strong>{focus} phút</strong>}, nghỉ {rest}
      </span>
      <span className="flex min-w-0 flex-1" aria-hidden>
        <span className={cn('h-3 rounded-l-[2px] border border-wood-edge bg-wood', checked && 'outline-2 outline-offset-1 outline-primary')} style={{ width: `${(focus / 110) * 100}%` } as CSSProperties} />
        <span className="h-3 rounded-r-[2px] bg-success/70" style={{ width: `${(rest / 110) * 100}%` }} />
      </span>
    </label>
  )
}

function MinuteInput({ label, value, limits, onChange }: { label: string; value: number; limits: { min: number; max: number }; onChange: (minutes: number) => void }) {
  return (
    <input
      key={value}
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={limits.min}
      max={limits.max}
      defaultValue={value}
      onBlur={(e) => {
        const next = Math.round(Number(e.target.value))
        if (!Number.isFinite(next) || next === value) return
        onChange(Math.min(limits.max, Math.max(limits.min, next)))
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="min-h-9 w-16 rounded-md border bg-background px-2 text-center font-semibold tabular-nums"
    />
  )
}
