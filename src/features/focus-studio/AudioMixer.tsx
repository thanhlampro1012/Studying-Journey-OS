/** Tiếng nền lúc học: chọn một khung cảnh, hoặc tự kéo từng tiếng. */
import { cn } from '@/lib/cn'
import { Sheet, button } from '@/components/paper'
import type { AudioMix } from '@/types/domain'
import { useFocusStore, type AudioSource } from './focusStore'
import { BINAURAL_BANDS, SOUND_SCENES, matchScene } from './presets'
import { YouTubeLibrary } from './YouTubeLibrary'

const SOURCES: { id: AudioSource; label: string }[] = [
  { id: 'mix', label: 'Tiếng nền' },
  { id: 'youtube', label: 'Nhạc YouTube' },
]

type GainKey = Exclude<keyof AudioMix, 'binauralHz'>

const LAYERS: { key: GainKey; label: string }[] = [
  { key: 'rainGain', label: 'Mưa rào' },
  { key: 'cicadaGain', label: 'Tiếng ve' },
  { key: 'brownNoiseGain', label: 'Quạt trần' },
  { key: 'pinkNoiseGain', label: 'Thác nước' },
  { key: 'binauralGain', label: 'Nhịp hai tai' },
]

export const choice = (active: boolean) =>
  cn('min-h-9 rounded-md border px-3 py-1.5 text-sm', active ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-edge bg-card hover:bg-secondary')

export function AudioMixer() {
  const { mix, audioOn, audioSource: source, setMix, setAudioOn, setAudioSource } = useFocusStore()
  const scene = matchScene(mix)

  return (
    <Sheet className="p-5" aria-labelledby="mixer-title">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="mixer-title" className="sr-only">Nghe gì lúc học</h2>
        <div className="flex gap-5" role="radiogroup" aria-label="Nghe gì lúc học">
          {SOURCES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={source === s.id}
              onClick={() => setAudioSource(s.id)}
              className={cn('border-b-2 pb-1 text-lg font-bold', source === s.id ? 'border-destructive' : 'border-transparent text-muted-foreground hover:text-foreground')}
            >
              {s.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAudioOn(!audioOn)} aria-pressed={audioOn} className={audioOn ? button.main : button.plain}>
          {audioOn ? 'Tắt tiếng' : 'Bật tiếng'}
        </button>
      </header>

      <div className="mt-4">
        {source === 'youtube' ? (
          <YouTubeLibrary />
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Khung cảnh">
              {SOUND_SCENES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  aria-pressed={scene === sc.id}
                  onClick={() => {
                    setMix(sc.gains)
                    if (!audioOn) setAudioOn(true)
                  }}
                  className={choice(scene === sc.id)}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <ul className="mt-5 space-y-2">
              {LAYERS.map(({ key, label }) => (
                <li key={key} className="flex items-center gap-4">
                  <label htmlFor={`mixer-${key}`} className="w-24 shrink-0 text-sm">{label}</label>
                  <input
                    id={`mixer-${key}`}
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={mix[key]}
                    aria-valuetext={mix[key] === 0 ? 'tắt' : `${Math.round(mix[key] * 100)} phần trăm`}
                    onChange={(e) => setMix({ [key]: Number(e.target.value) })}
                    className="min-w-0 flex-1 accent-[var(--primary)]"
                  />
                </li>
              ))}
            </ul>
            {mix.binauralGain > 0 && (
              <div className="animate-fade-in mt-3 text-sm">
                <p className="text-muted-foreground">Hai tai nghe hai nốt lệch nhau một chút nên phải đeo tai nghe. Có người hợp, có người không.</p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Tốc độ nhịp hai tai">
                  {BINAURAL_BANDS.map((band) => (
                    <button key={band.hz} type="button" role="radio" aria-checked={mix.binauralHz === band.hz} title={band.hint} onClick={() => setMix({ binauralHz: band.hz })} className={choice(mix.binauralHz === band.hz)}>
                      {band.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
