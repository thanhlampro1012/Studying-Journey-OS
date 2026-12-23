import { ArrowRightCircle, Timer } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSubjects } from '@/features/subjects/useSubjects'
import { AudioMixer } from './AudioMixer'
import { useFocusStore } from './focusStore'
import { TIMER_PATTERNS, presetIcon } from './presets'
import { RecentSessions } from './RecentSessions'
import { useRecentFocusSessions } from './useFocusSessions'
import { usePresets } from './usePresets'

const chip = (active: boolean) =>
  cn(
    'rounded-lg border px-3 py-1.5 text-sm transition',
    active ? 'border-primary bg-primary/15 text-primary' : 'border-border hover:bg-secondary',
  )

export function FocusStudioPage() {
  const presets = usePresets()
  const subjects = useSubjects()
  const recent = useRecentFocusSessions(1)
  const { config, subjectId, activePresetId, timer } = useFocusStore()
  const { setConfig, setSubject, applyPreset } = useFocusStore.getState()
  const locked = timer.status !== 'idle' // không đổi cấu hình giữa phiên
  const lastNext = recent.data?.[0]?.microLogNext

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Focus Studio</h1>
        <p className="text-sm text-muted-foreground">
          Đồng hồ và âm thanh chạy xuyên mọi trang — chuyển trang thoải mái, không bao giờ bị ngắt.
        </p>
      </header>

      {lastNext && (
        <p className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
          <ArrowRightCircle className="size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <strong>Lần trước bạn hẹn làm tiếp:</strong> {lastNext}
          </span>
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p)}
            className={cn(
              'rounded-xl border bg-card p-4 text-left transition hover:border-primary/50',
              activePresetId === p.id ? 'border-primary' : 'border-border',
            )}
          >
            <PresetBadge id={p.id} active={activePresetId === p.id} />
            <p className="mt-2 font-medium">{p.name}</p>
            <p className="text-xs text-muted-foreground">
              {p.pomodoroMinutes}/{p.breakMinutes} phút{p.zenMode ? ' · Zen Mode' : ''}
            </p>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-card p-5" aria-labelledby="timer-title">
            <h2 id="timer-title" className="flex items-center gap-2 font-semibold">
              <Timer className="size-5 text-primary" aria-hidden /> Đồng hồ
            </h2>
            <fieldset disabled={locked} className="mt-4 space-y-4 disabled:opacity-60">
              <div className="flex flex-wrap gap-2">
                {TIMER_PATTERNS.map((p) => (
                  <button
                    key={p.focus}
                    type="button"
                    className={chip(config.mode === 'pomodoro' && config.focusMinutes === p.focus)}
                    onClick={() => setConfig({ mode: 'pomodoro', focusMinutes: p.focus, breakMinutes: p.rest })}
                  >
                    {p.focus}/{p.rest}
                  </button>
                ))}
                <button
                  type="button"
                  className={chip(config.mode === 'flowtime')}
                  onClick={() => setConfig({ mode: 'flowtime' })}
                  title="Đếm xuôi — học đến khi hết mạch rồi bấm Kết thúc"
                >
                  Flowtime ∞
                </button>
              </div>
              <label className="block text-sm">
                <span className="text-muted-foreground">Môn học của phiên</span>
                <select
                  value={subjectId ?? ''}
                  onChange={(e) => setSubject(e.target.value || null)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2"
                >
                  <option value="">Không gắn môn</option>
                  {subjects.data?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
            {locked && (
              <p className="mt-3 text-xs text-muted-foreground">Đang trong phiên — kết thúc hoặc hủy để đổi cấu hình.</p>
            )}
          </section>
          <RecentSessions />
        </div>
        <AudioMixer />
      </div>
    </section>
  )
}

function PresetBadge({ id, active }: { id: string; active: boolean }) {
  const Icon = presetIcon(id)
  return (
    <span className={`grid size-9 place-items-center rounded-lg ${active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
      {/* oxlint-disable-next-line react/static-components -- presetIcon trả về component có sẵn trong bảng tra, không tạo mới mỗi lần render */}
      <Icon className="size-[18px]" aria-hidden />
    </span>
  )
}
