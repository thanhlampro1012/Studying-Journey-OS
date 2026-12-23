import type { AudioMix, StudyPreset } from '@/types/domain'

export const SILENT_MIX: AudioMix = {
  binauralHz: 16,
  binauralGain: 0,
  brownNoiseGain: 0.3,
  pinkNoiseGain: 0,
  rainGain: 0,
  cicadaGain: 0,
}

/** Kiểu học dùng khi hồ sơ chưa lưu kiểu nào. */
export const DEFAULT_PRESETS: StudyPreset[] = [
  {
    id: 'preset_late_night',
    name: 'Học khuya',
    pomodoroMinutes: 50,
    breakMinutes: 10,
    zenMode: true,
    audioMix: { binauralHz: 40, binauralGain: 0, brownNoiseGain: 0.2, pinkNoiseGain: 0, rainGain: 0.35, cicadaGain: 0 },
  },
  {
    id: 'preset_algo_grind',
    name: 'Cày bài tập',
    pomodoroMinutes: 45,
    breakMinutes: 10,
    zenMode: false,
    audioMix: { binauralHz: 16, binauralGain: 0.12, brownNoiseGain: 0.25, pinkNoiseGain: 0, rainGain: 0, cicadaGain: 0 },
  },
  {
    id: 'preset_exam_crunch',
    name: 'Sát ngày thi',
    pomodoroMinutes: 35,
    breakMinutes: 5,
    zenMode: true,
    audioMix: { binauralHz: 10, binauralGain: 0, brownNoiseGain: 0.3, pinkNoiseGain: 0, rainGain: 0, cicadaGain: 0.12 },
  },
]

export const BINAURAL_BANDS = [
  { hz: 10, label: 'Chậm', hint: '10 Hz' },
  { hz: 16, label: 'Vừa', hint: '16 Hz' },
  { hz: 40, label: 'Nhanh', hint: '40 Hz' },
] as const

type SceneGains = Omit<AudioMix, 'binauralHz'>
const only = (gains: Partial<SceneGains>): SceneGains => ({ binauralGain: 0, brownNoiseGain: 0, pinkNoiseGain: 0, rainGain: 0, cicadaGain: 0, ...gains })

/** Khung cảnh một chạm: đặt mọi lớp tiếng cùng lúc. */
export const SOUND_SCENES: { id: string; label: string; gains: SceneGains }[] = [
  { id: 'rain', label: 'Mưa ngoài hiên', gains: only({ rainGain: 0.6 }) },
  { id: 'summer', label: 'Trưa hè', gains: only({ cicadaGain: 0.3, brownNoiseGain: 0.15 }) },
  { id: 'fan', label: 'Quạt trần', gains: only({ brownNoiseGain: 0.4 }) },
  { id: 'fall', label: 'Gần thác nước', gains: only({ pinkNoiseGain: 0.45 }) },
]

/** Bộ trộn đang khớp đúng cảnh nào (để tô sáng nút). */
export function matchScene(mix: AudioMix): string | null {
  const same = (a: number, b: number) => Math.abs(a - b) < 0.005
  const keys = ['binauralGain', 'brownNoiseGain', 'pinkNoiseGain', 'rainGain', 'cicadaGain'] as const
  return SOUND_SCENES.find(({ gains }) => keys.every((k) => same(gains[k], mix[k])))?.id ?? null
}

export const TIMER_PATTERNS = [
  { focus: 25, rest: 5 },
  { focus: 50, rest: 10 },
  { focus: 90, rest: 20 },
] as const

export const MINUTE_LIMITS = { focus: { min: 5, max: 180 }, rest: { min: 1, max: 60 } } as const
