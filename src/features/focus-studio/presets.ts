import { Flame, Moon, Target, Zap, type LucideIcon } from 'lucide-react'
import type { AudioMix, StudyPreset } from '@/types/domain'

export const SILENT_MIX: AudioMix = {
  binauralHz: 16,
  binauralGain: 0,
  brownNoiseGain: 0.3,
  pinkNoiseGain: 0,
  rainGain: 0,
}

/** Preset dự phòng khi hồ sơ (Cloud Mode mới) chưa có preset nào — giống dữ liệu demo. */
export const DEFAULT_PRESETS: StudyPreset[] = [
  {
    id: 'preset_late_night',
    name: 'Học khuya tập trung sâu',
    pomodoroMinutes: 50,
    breakMinutes: 10,
    zenMode: true,
    audioMix: { binauralHz: 40, binauralGain: 0.15, brownNoiseGain: 0.3, pinkNoiseGain: 0, rainGain: 0.2 },
  },
  {
    id: 'preset_algo_grind',
    name: 'Cày Thuật toán',
    pomodoroMinutes: 45,
    breakMinutes: 10,
    zenMode: false,
    audioMix: { binauralHz: 16, binauralGain: 0.12, brownNoiseGain: 0.25, pinkNoiseGain: 0, rainGain: 0 },
  },
  {
    id: 'preset_exam_crunch',
    name: 'Nước rút trước kỳ thi',
    pomodoroMinutes: 35,
    breakMinutes: 5,
    zenMode: true,
    audioMix: { binauralHz: 10, binauralGain: 0.1, brownNoiseGain: 0.35, pinkNoiseGain: 0, rainGain: 0.15 },
  },
]

/** Icon nét (lucide) cho preset — đồng bộ với bộ icon của toàn app thay vì emoji. */
export const PRESET_ICONS: Record<string, LucideIcon> = {
  preset_late_night: Moon,
  preset_algo_grind: Zap,
  preset_exam_crunch: Flame,
}

export const presetIcon = (id: string): LucideIcon => PRESET_ICONS[id] ?? Target

export const BINAURAL_BANDS = [
  { hz: 10, label: 'Alpha 10Hz', hint: 'Thư giãn, đọc hiểu' },
  { hz: 16, label: 'Beta 16Hz', hint: 'Tập trung, giải bài' },
  { hz: 40, label: 'Gamma 40Hz', hint: 'Học sâu' },
] as const

type SceneGains = Pick<AudioMix, 'binauralGain' | 'brownNoiseGain' | 'pinkNoiseGain' | 'rainGain'>

/** Cảnh âm thanh 1 chạm: đặt cả 4 lớp cùng lúc (dải sóng não giữ nguyên lựa chọn của người dùng). */
export const SOUND_SCENES: { id: string; label: string; hint: string; gains: SceneGains }[] = [
  { id: 'rain', label: 'Tiếng mưa', hint: 'Chỉ mưa rào', gains: { binauralGain: 0, brownNoiseGain: 0, pinkNoiseGain: 0, rainGain: 0.6 } },
  { id: 'brainwave', label: 'Sóng não', hint: 'Chỉ binaural — cần tai nghe', gains: { binauralGain: 0.2, brownNoiseGain: 0, pinkNoiseGain: 0, rainGain: 0 } },
  { id: 'rain-brainwave', label: 'Mưa + sóng não', hint: 'Mưa nền, sóng não nhẹ', gains: { binauralGain: 0.12, brownNoiseGain: 0, pinkNoiseGain: 0, rainGain: 0.5 } },
  { id: 'brown', label: 'Brown noise', hint: 'Trầm, che tiếng ồn', gains: { binauralGain: 0, brownNoiseGain: 0.4, pinkNoiseGain: 0, rainGain: 0 } },
]

/** Bộ trộn đang khớp đúng cảnh nào (để tô sáng nút). */
export function matchScene(mix: AudioMix): string | null {
  const same = (a: number, b: number) => Math.abs(a - b) < 0.005
  const scene = SOUND_SCENES.find(({ gains: g }) =>
    same(g.binauralGain, mix.binauralGain) && same(g.brownNoiseGain, mix.brownNoiseGain) && same(g.pinkNoiseGain, mix.pinkNoiseGain) && same(g.rainGain, mix.rainGain),
  )
  return scene?.id ?? null
}

export const TIMER_PATTERNS = [
  { focus: 25, rest: 5 },
  { focus: 50, rest: 10 },
  { focus: 90, rest: 20 },
] as const
