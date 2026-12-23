/**
 * Những việc làm được từ ô Tìm nhanh, dựng lại theo trạng thái hiện tại (đồng hồ đang chạy hay không,
 * tiếng nền bật hay tắt...). Mỗi việc là dữ liệu thuần + hàm `run`, giao diện không cần biết việc đó làm gì.
 */
import { useNavigate } from 'react-router'
import { useThemeStore } from '@/app/theme/themeStore'
import { useFocusStore } from '@/features/focus-studio/focusStore'
import { SOUND_SCENES } from '@/features/focus-studio/presets'
import { usePresets } from '@/features/focus-studio/usePresets'
import { useScratchpadStore } from '@/features/scratchpad/scratchpadStore'
import { readTaskLine } from '@/features/subjects/lib/quickTask'
import { dueLabel } from '@/features/subjects/lib/today'
import { useSubjects } from '@/features/subjects/useSubjects'
import { useTaskActions } from '@/features/subjects/useTasks'
import { useViewerStore } from '@/features/viewer/viewerStore'
import { parseQuickCommand } from '@/lib/search'
import { THEME_OPTIONS } from '@/lib/theme'

export interface CommandItem {
  id: string
  group: 'Làm ngay' | 'Mở trang' | 'Cây thước' | 'Nhịp học' | 'Tiếng nền' | 'Môn học' | 'Ghi chú' | 'Lỗi sai' | 'Thẻ ôn' | 'Tài liệu' | 'Mặt giấy'
  label: string
  hint?: string
  keywords?: string[]
  /** Đã xếp hạng ở tầng tìm kiếm (khớp cả thân bài): hiện nguyên, không lọc lại theo nhãn. */
  ranked?: boolean
  run: () => void
}

/** [đường dẫn, nhãn, từ khoá không dấu]. */
const PAGES: [string, string, string[]][] = [
  ['/', 'Bàn học', ['trang chu', 'home', 'mon hoc', 'hom nay']],
  ['/timetable', 'Thời khoá biểu', ['lich hoc', 'tkb', 'tiet', 'timetable']],
  ['/focus', 'Giờ tự học', ['pomodoro', 'tieng nen', 'focus', 'mixer']],
  ['/reader', 'Đọc và ghi', ['doc pdf', 'ghi chu', 'tai lieu', 'reader']],
  ['/review', 'Ôn thẻ', ['flashcard', 'on tap', 'the', 'review']],
  ['/exam', 'Thi thử', ['thi', 'de thi', 'exam', 'kiem tra']],
  ['/mistakes', 'Sổ lỗi sai', ['loi sai', 'mistake', 'sai']],
  ['/analytics', 'Thống kê', ['thong ke', 'analytics', 'san sang', 'streak']],
  ['/algo', 'Thuật toán', ['algo', 'codeforces', 'snippet', 'cp']],
  ['/graph', 'Sơ đồ ghi chú', ['do thi', 'lien ket', 'wiki', 'mind map', 'graph']],
  ['/english?tab=vocab', 'Ôn từ vựng tiếng Anh', ['tieng anh', 'english', 'tu vung', 'vocab', 'linhlam']],
  ['/english?tab=ielts', 'Phòng luyện IELTS', ['ielts', 'tieng anh', 'english', 'listening', 'writing', 'speaking']],
  ['/report', 'Báo cáo học kỳ', ['bao cao', 'hoc ky', 'report', 'pdf', 'in']],
  ['/analytics?wrapup=1', 'Phiếu bé ngoan tuần này', ['tong ket tuan', 'phieu be ngoan', 'anh', 'png', 'chia se']],
]

export function useCommands(query: string): CommandItem[] {
  const navigate = useNavigate()
  const presets = usePresets()
  const subjects = useSubjects()
  const tasks = useTaskActions()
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
      group: 'Làm ngay',
      label: quick.type === 'flowtime' ? 'Học tới lúc muốn nghỉ' : `Học ${quick.minutes} phút, bắt đầu luôn`,
      keywords: [query], // luôn khớp với chính câu vừa gõ
      run: () => {
        focus.setConfig(quick.type === 'flowtime' ? { mode: 'flowtime' } : { mode: 'pomodoro', focusMinutes: quick.minutes })
        useFocusStore.getState().start()
      },
    })
  }

  // Gõ một câu có tên môn và hạn nộp thì ghi thẳng vào trang hôm nay, khỏi rời trang đang đọc
  const task = readTaskLine(query, subjects.data ?? [], new Date())
  if (task?.subjectId && task.dueDate) {
    const { subjectId, dueDate, title } = task
    items.push({
      id: 'quick-task',
      group: 'Làm ngay',
      label: `Ghi việc: ${title}`,
      hint: `${subjects.data?.find((s) => s.id === subjectId)?.name}, hạn ${dueLabel(dueDate, new Date())}`,
      keywords: [query],
      run: () => tasks.save.mutate({ task: { id: crypto.randomUUID(), subjectId, title, dueDate, done: false }, isNew: true }),
    })
  }

  for (const [to, label, keywords] of PAGES) items.push({ id: `nav-${to}`, group: 'Mở trang', label, keywords, run: () => void navigate(to) })
  items.push(
    { id: 'scratchpad', group: 'Mở trang', label: 'Giấy nháp', hint: 'Alt D', keywords: ['bang nhap', 'nhap', 've', 'scratchpad', 'draw'], run: () => useScratchpadStore.getState().toggle() },
    { id: 'viewer', group: 'Mở trang', label: 'Mở tệp', hint: 'Alt O', keywords: ['mo file', 'xem file', 'word', 'excel', 'powerpoint', 'anh', 'pdf'], run: () => useViewerStore.getState().toggle() },
  )

  if (timer.status === 'running') {
    items.push({ id: 'pause', group: 'Cây thước', label: 'Tạm dừng', run: focus.pause })
  } else if (timer.status === 'paused') {
    items.push({ id: 'resume', group: 'Cây thước', label: 'Học tiếp', run: focus.resume })
  } else {
    items.push(
      { id: 'start', group: 'Cây thước', label: 'Bắt đầu học', keywords: ['pomodoro', 'start', 'bat dau'], run: focus.start },
      { id: 'break', group: 'Cây thước', label: 'Ra chơi', keywords: ['break', 'nghi', 'giai lao'], run: focus.startBreak },
    )
  }
  if (active && !onBreak) items.push({ id: 'finish', group: 'Cây thước', label: 'Kết thúc và ghi lại buổi học', run: focus.finish })
  if (active) items.push({ id: 'cancel', group: 'Cây thước', label: 'Hủy buổi học', run: focus.cancel })
  items.push(
    { id: 'zen', group: 'Cây thước', label: focus.zenMode ? 'Hiện lại mục lục' : 'Ẩn mục lục', keywords: ['zen', 'an sidebar', 'tap trung', 'toan man hinh'], run: () => focus.setZenMode(!focus.zenMode) },
    { id: 'audio', group: 'Tiếng nền', label: focus.audioOn ? 'Tắt tiếng nền' : 'Bật tiếng nền', keywords: ['nhac', 'am thanh', 'tieng on'], run: () => focus.setAudioOn(!focus.audioOn) },
  )
  for (const scene of SOUND_SCENES) {
    items.push({
      id: `scene-${scene.id}`,
      group: 'Tiếng nền',
      label: scene.label,
      keywords: ['am thanh', 'tieng'],
      run: () => {
        focus.setAudioSource('mix')
        focus.setMix(scene.gains)
        focus.setAudioOn(true)
      },
    })
  }
  for (const p of presets) {
    items.push({ id: `preset-${p.id}`, group: 'Nhịp học', label: p.name, hint: `${p.pomodoroMinutes} phút, nghỉ ${p.breakMinutes}`, keywords: ['preset'], run: () => focus.applyPreset(p) })
  }
  for (const s of subjects.data ?? []) {
    items.push({
      id: `subject-${s.id}`,
      group: 'Môn học',
      label: s.name,
      hint: focus.subjectId === s.id ? 'Đang học môn này' : 'Chọn để học',
      keywords: s.code ? [s.code] : [],
      run: () => focus.setSubject(s.id),
    })
  }
  for (const o of THEME_OPTIONS) {
    if (o.value === theme.preference) continue
    items.push({
      id: `theme-${o.value}`,
      group: 'Mặt giấy',
      label: o.label,
      keywords: ['theme', 'giao dien', o.value === 'dark' ? 'toi dark mode' : o.value === 'light' ? 'sang light mode' : 'system'],
      run: () => theme.setPreference(o.value),
    })
  }
  return items
}
