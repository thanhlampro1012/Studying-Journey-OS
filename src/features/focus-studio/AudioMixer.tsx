import { Headphones, Power } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { AudioMix } from '@/types/domain'
import { useFocusStore, type AudioSource } from './focusStore'
import { BINAURAL_BANDS, SOUND_SCENES, matchScene } from './presets'
import { YouTubeLibrary } from './YouTubeLibrary'

const SOURCES: { id: AudioSource; label: string }[] = [
  { id: 'mix', label: 'Mưa · sóng não · noise' },
  { id: 'youtube', label: 'Nhạc YouTube' },
]

const pill = (active: boolean) =>
  cn(
    'rounded-full border px-3 py-1 text-xs transition',
    active ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:text-foreground',
  )

type GainKey = 'binauralGain' | 'brownNoiseGain' | 'pinkNoiseGain' | 'rainGain'

const LAYERS: { key: GainKey; label: string; hint: string }[] = [
  { key: 'binauralGain', label: 'Sóng não Binaural', hint: 'Cần tai nghe để cảm nhận' },
  { key: 'brownNoiseGain', label: 'Brown Noise', hint: 'Trầm ấm, che tiếng ồn' },
  { key: 'pinkNoiseGain', label: 'Pink Noise', hint: 'Như thác nước xa' },
  { key: 'rainGain', label: 'Mưa rào', hint: 'Lúc nặng lúc nhẹ' },
]

export function AudioMixer() {
  const mix = useFocusStore((s) => s.mix)
  const audioOn = useFocusStore((s) => s.audioOn)
  const setMix = useFocusStore((s) => s.setMix)
  const setAudioOn = useFocusStore((s) => s.setAudioOn)
  const source = useFocusStore((s) => s.audioSource)
  const setAudioSource = useFocusStore((s) => s.setAudioSource)
  const scene = matchScene(mix)

  return (
    <section className="rounded-xl border border-border bg-card p-5" aria-labelledby="mixer-title">
      <header className="flex items-center justify-between">
        <h2 id="mixer-title" className="flex items-center gap-2 font-semibold">
          <Headphones className="size-5 text-primary" aria-hidden /> Bộ trộn âm thanh
        </h2>
        <button
          type="button"
          onClick={() => setAudioOn(!audioOn)}
          aria-pressed={audioOn}
          className={cn(
            'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
            audioOn ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
          )}
        >
          <Power className="size-4" aria-hidden /> {audioOn ? 'Đang phát' : 'Đang tắt'}
        </button>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1" role="radiogroup" aria-label="Nguồn âm thanh">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={source === s.id}
            onClick={() => setAudioSource(s.id)}
            className={cn(
              'rounded-md px-2 py-1.5 text-xs font-medium transition',
              source === s.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {source === 'youtube' ? (
        <div className="mt-4">
          <YouTubeLibrary />
        </div>
      ) : (
        <>
          <p className="mt-3 text-xs text-muted-foreground">Tổng hợp trực tiếp bằng Web Audio API — không tải file nhạc nào, chạy cả khi offline.</p>

          <p className="mt-4 text-xs font-medium text-muted-foreground">Chọn nhanh</p>
          <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Cảnh âm thanh">
            {SOUND_SCENES.map((sc) => (
              <button
                key={sc.id}
                type="button"
                aria-pressed={scene === sc.id}
                title={sc.hint}
                onClick={() => {
                  setMix(sc.gains)
                  if (!audioOn) setAudioOn(true)
                }}
                className={pill(scene === sc.id)}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs font-medium text-muted-foreground">Dải sóng não</p>
          <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Dải sóng não">
            {BINAURAL_BANDS.map((band) => (
              <button
                key={band.hz}
                type="button"
                role="radio"
                aria-checked={mix.binauralHz === band.hz}
                title={band.hint}
                onClick={() => setMix({ binauralHz: band.hz })}
                className={pill(mix.binauralHz === band.hz)}
              >
                {band.label}
              </button>
            ))}
          </div>

          <ul className="mt-5 space-y-4">
            {LAYERS.map((layer) => (
              <MixerSlider key={layer.key} layer={layer} value={mix[layer.key]} onChange={setMix} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function MixerSlider({
  layer,
  value,
  onChange,
}: {
  layer: (typeof LAYERS)[number]
  value: number
  onChange: (patch: Partial<AudioMix>) => void
}) {
  const id = `mixer-${layer.key}`
  return (
    <li>
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id}>{layer.label}</label>
        <span className="font-mono text-xs text-muted-foreground">{Math.round(value * 100)}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange({ [layer.key]: Number(e.target.value) })}
        className="mt-1 w-full accent-[var(--primary)]"
      />
      <p className="text-[11px] text-muted-foreground">{layer.hint}</p>
    </li>
  )
}
