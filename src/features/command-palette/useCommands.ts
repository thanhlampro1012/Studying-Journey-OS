/**
 * Danh sách lệnh của Ctrl+K, dựng lại theo trạng thái hiện tại (đồng hồ đang chạy hay không,
 * âm thanh bật hay tắt...). Mỗi lệnh là dữ liệu thuần + hàm `run` -> UI palette không cần biết
 * lệnh làm gì.
 */
import { useNavigate } from 'react-router'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'
import { useViewerStore } from '@/features/viewer/viewerStore'
import {
  BarChart3,
  BookOpen,
  BookOpenText,
  CalendarDays,
  Check,
  Code2,
  Coffee,
  FileText,
  Headphones,
  GraduationCap,
  Languages,
  PencilRuler,
  ImageDown,
  Layers,
  LayoutDashboard,
  Maximize2,
  Monitor,
  Moon,
  Network,
  PanelRight,
  Sun,
  Pause,
  Play,
  Swords,
  Timer,
  TriangleAlert,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useThemeStore } from '@/app/theme/themeStore'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { BINAURAL_BANDS, presetIcon } from '@/features/focus-studio/presets'
import { usePresets } from '@/features/focus-studio/usePresets'
import { useSubjects } from '@/features/subjects/useSubjects'
import { parseQuickCommand } from '@/lib/search'
import { THEME_OPTIONS } from '@/lib/theme'

export interface CommandItem {
  id: string
  group: 'Lệnh nhanh' | 'Điều hướng' | 'Focus Dock' | 'Preset' | 'Âm thanh' | 'Môn học' | 'Ghi chú' | 'Lỗi sai' | 'Thẻ ôn' | 'Tài liệu' | 'Giao diện'
  label: string
  hint?: string
  keywords?: string[]
  icon: LucideIcon
  /** Đã xếp hạng ở tầng tìm kiếm (khớp cả thân bài): palette hiện nguyên, không lọc lại theo nhãn. */
  ranked?: boolean
  run: () => void
}

export function useCommands(query: string): CommandItem[] {
  const navigate = useNavigate()
  const presets = usePresets()
  const subjects = useSubjects()
  const focus = useFocusStore()
  const { timer } = focus
  const active = timer.status === 'running' || timer.status === 'paused'
  const onBreak = timer.status !== 'idle' && timer.phase === 'break'
  const theme = useThemeStore()
  const items: CommandItem[] = []

  const quick = parseQuickCommand(query)
  if (quick && !active) {
    items.push({
      id: 'quick-start',
      group: 'Lệnh nhanh',
      label: quick.type === 'flowtime' ? 'Bắt đầu Flowtime (đếm xuôi)' : `Bắt đầu Pomodoro ${quick.minutes} phút`,
      icon: Timer,
      keywords: [query], // luôn khớp với chính câu vừa gõ
      run: () => {
        focus.setConfig(quick.type === 'flowtime' ? { mode: 'flowtime' } : { mode: 'pomodoro', focusMinutes: quick.minutes })
        useFocusStore.getState().start()
      },
    })
  }

  items.push(
    { id: 'nav-home', group: 'Điều hướng', label: 'Môn học', keywords: ['trang chu', 'home'], icon: LayoutDashboard, run: () => void navigate('/') },
    { id: 'nav-timetable', group: 'Điều hướng', label: 'Thời khóa biểu tuần', keywords: ['thoi khoa bieu', 'lich hoc', 'timetable', 'ics'], icon: CalendarDays, run: () => void navigate('/timetable') },
    { id: 'nav-focus', group: 'Điều hướng', label: 'Focus Studio', keywords: ['bo tron am thanh', 'mixer'], icon: Headphones, run: () => void navigate('/focus') },
    { id: 'nav-review', group: 'Điều hướng', label: 'Ôn thẻ (SM-2)', keywords: ['flashcard', 'on tap', 'the', 'spaced repetition', 'review'], icon: Layers, run: () => void navigate('/review') },
    { id: 'nav-exam', group: 'Điều hướng', label: 'Thi thử (Boss Fight)', keywords: ['thi', 'de thi', 'exam', 'kiem tra'], icon: Swords, run: () => void navigate('/exam') },
    { id: 'nav-algo', group: 'Điều hướng', label: 'Thuật toán · Codeforces', keywords: ['algo', 'thuat toan', 'codeforces', 'snippet', 'cp'], icon: Code2, run: () => void navigate('/algo') },
    { id: 'nav-graph', group: 'Điều hướng', label: 'Đồ thị tri thức', keywords: ['knowledge graph', 'do thi', 'lien ket', 'wiki', 'mind map', 'ban do'], icon: Network, run: () => void navigate('/graph') },
    { id: 'nav-analytics', group: 'Điều hướng', label: 'Thống kê · Readiness', keywords: ['thong ke', 'analytics', 'heatmap', 'readiness', 'san sang', 'streak'], icon: BarChart3, run: () => void navigate('/analytics') },
    { id: 'scratchpad', group: 'Điều hướng', label: 'Bảng nháp (Alt + D)', keywords: ['bang nhap', 'nhap', 've', 'scratchpad', 'canvas', 'draw'], icon: PencilRuler, run: () => useScratchpadStore.getState().toggle() },
    { id: 'viewer', group: 'Điều hướng', label: 'Mở / xem file (Alt + O)', keywords: ['mo file', 'xem file', 'word', 'excel', 'powerpoint', 'anh', 'pdf', 'viewer', 'artifact'], icon: PanelRight, run: () => useViewerStore.getState().toggle() },
    { id: 'report', group: 'Điều hướng', label: 'Báo cáo học kỳ (PDF)', keywords: ['bao cao', 'hoc ky', 'semester', 'report', 'pdf', 'in'], icon: FileText, run: () => void navigate('/report') },
    { id: 'wrapup', group: 'Điều hướng', label: 'Tải ảnh tổng kết tuần', keywords: ['tong ket tuan', 'weekly', 'wrap up', 'png', 'chia se', 'anh'], icon: ImageDown, run: () => void navigate('/analytics?wrapup=1') },
    { id: 'nav-mistakes', group: 'Điều hướng', label: 'Kho lỗi sai', keywords: ['loi sai', 'mistake', 'sai'], icon: TriangleAlert, run: () => void navigate('/mistakes') },
    { id: 'nav-reader', group: 'Điều hướng', label: 'Split Reader', keywords: ['doc pdf', 'ghi chu', 'tai lieu', 'reader'], icon: BookOpenText, run: () => void navigate('/reader') },
    { id: 'nav-vocab', group: 'Điều hướng', label: 'Ôn từ vựng tiếng Anh', keywords: ['tieng anh', 'english', 'tu vung', 'vocab', 'linhlam', 'flashcard'], icon: Languages, run: () => void navigate('/english?tab=vocab') },
    { id: 'nav-ielts', group: 'Điều hướng', label: 'Phòng luyện IELTS', keywords: ['ielts', 'tieng anh', 'english', 'listening', 'writing', 'speaking'], icon: GraduationCap, run: () => void navigate('/english?tab=ielts') },
  )

  if (timer.status === 'running') {
    items.push({ id: 'pause', group: 'Focus Dock', label: 'Tạm dừng phiên', icon: Pause, run: focus.pause })
  } else if (timer.status === 'paused') {
    items.push({ id: 'resume', group: 'Focus Dock', label: 'Tiếp tục phiên', icon: Play, run: focus.resume })
  } else {
    items.push(
      { id: 'start', group: 'Focus Dock', label: 'Bắt đầu phiên tập trung', keywords: ['pomodoro', 'start'], icon: Play, run: focus.start },
      { id: 'break', group: 'Focus Dock', label: 'Nghỉ giải lao', keywords: ['break', 'nghi'], icon: Coffee, run: focus.startBreak },
    )
  }
  if (active && !onBreak) {
    items.push({ id: 'finish', group: 'Focus Dock', label: 'Kết thúc & ghi nhật ký', icon: Check, run: focus.finish })
  }
  if (active) items.push({ id: 'cancel', group: 'Focus Dock', label: 'Hủy phiên', icon: X, run: focus.cancel })
  for (const o of THEME_OPTIONS) {
    if (o.value === theme.preference) continue
    items.push({
      id: `theme-${o.value}`,
      group: 'Giao diện',
      label: `Giao diện: ${o.label}`,
      keywords: ['theme', 'giao dien', 'sang toi', o.value === 'dark' ? 'dark mode' : o.value === 'light' ? 'light mode' : 'system'],
      icon: o.value === 'dark' ? Moon : o.value === 'light' ? Sun : Monitor,
      run: () => theme.setPreference(o.value),
    })
  }
  items.push(
    {
      id: 'zen',
      group: 'Focus Dock',
      label: focus.zenMode ? 'Thoát Zen Mode' : 'Bật Zen Mode',
      keywords: ['an sidebar', 'tap trung'],
      icon: Maximize2,
      run: () => focus.setZenMode(!focus.zenMode),
    },
    {
      id: 'audio',
      group: 'Âm thanh',
      label: focus.audioOn ? 'Tắt âm thanh tập trung' : 'Bật âm thanh tập trung',
      keywords: ['nhac', 'noise', 'tieng on'],
      icon: Headphones,
      run: () => focus.setAudioOn(!focus.audioOn),
    },
  )

  for (const band of BINAURAL_BANDS) {
    items.push({
      id: `band-${band.hz}`,
      group: 'Âm thanh',
      label: `Sóng não ${band.label}`,
      hint: band.hint,
      keywords: ['binaural'],
      icon: Waves,
      run: () => {
        focus.setMix({ binauralHz: band.hz, binauralGain: Math.max(focus.mix.binauralGain, 0.12) })
        if (!focus.audioOn) focus.setAudioOn(true)
      },
    })
  }

  for (const p of presets) {
    items.push({
      id: `preset-${p.id}`,
      group: 'Preset',
      label: p.name,
      hint: `${p.pomodoroMinutes}/${p.breakMinutes} phút`,
      keywords: [p.name, 'preset'],
      icon: presetIcon(p.id),
      run: () => focus.applyPreset(p),
    })
  }

  for (const s of subjects.data ?? []) {
    items.push({
      id: `subject-${s.id}`,
      group: 'Môn học',
      label: s.name,
      hint: focus.subjectId === s.id ? 'Đang gắn với phiên học' : 'Gắn vào phiên học',
      keywords: s.code ? [s.code] : [],
      icon: BookOpen,
      run: () => focus.setSubject(s.id),
    })
  }

  return items
}
