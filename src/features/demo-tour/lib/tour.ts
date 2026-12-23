/**
 * Recruiter Guided Tour (30 giây) — logic thuần, không phụ thuộc React.
 *
 * Ý tưởng: tour KHÔNG bắt người xem bấm "Tiếp" liên tục. Mỗi bước tự đánh dấu xong khi app
 * nhận được một "tín hiệu" tương ứng (gõ tìm kiếm trong Ctrl+K, bật âm thanh/đồng hồ, vào trang...).
 * Thứ tự làm tùy ý: bước hiện tại luôn là bước đầu tiên CHƯA xong.
 *
 * Trạng thái lưu ở localStorage -> đi qua Zod (`parseTourState`), dữ liệu hỏng thì quay về mặc định.
 */
import { z } from 'zod'
import { normalizeVi } from '@/lib/search'

export const TOUR_STORAGE_KEY = 'studyos:recruiter-tour'

export const TourStepIdSchema = z.enum(['search', 'audio', 'reader', 'graph'])
export type TourStepId = z.infer<typeof TourStepIdSchema>

export interface TourStep {
  id: TourStepId
  title: string
  /** Việc người xem cần làm. */
  task: string
  /** Điểm kỹ thuật đứng sau — một câu, để người xem biết mình đang nhìn cái gì. */
  tech: string
  /** Nhãn nút "Làm giúp tôi". */
  actionLabel: string
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'search',
    title: 'Tìm kiếm không dấu',
    task: 'Nhấn Ctrl + K rồi gõ "mang may tinh".',
    tech: 'Chuẩn hóa NFD + bỏ dấu, chấm điểm khớp đầu từ & viết tắt; tìm cả trong nội dung ghi chú.',
    actionLabel: 'Mở Ctrl + K giúp tôi',
  },
  {
    id: 'audio',
    title: 'Focus Dock bất tử',
    task: 'Bấm "Bắt đầu" hoặc bật tai nghe ở thanh dưới cùng, rồi chuyển sang trang khác.',
    tech: 'Âm thanh tự tổng hợp bằng Web Audio; state nằm ngoài Router nên chuyển trang không ngắt.',
    actionLabel: 'Bật âm thanh giúp tôi',
  },
  {
    id: 'reader',
    title: 'Split Reader',
    task: 'Mở Split Reader: tài liệu bên trái, ghi chú Markdown/LaTeX và liên kết [[wiki]] bên phải.',
    tech: 'PDF đọc trong Web Worker, lưu ngay trong IndexedDB nên dùng được khi offline. Thử thêm Alt + D: bảng nháp Canvas để vẽ đồ thị, cây.',
    actionLabel: 'Mở ghi chú OSPF',
  },
  {
    id: 'graph',
    title: 'Đồ thị tri thức & Thống kê',
    task: 'Mở Đồ thị tri thức (hoặc Thống kê) để xem mọi thứ nối với nhau thế nào.',
    tech: 'Bố cục lực Fruchterman–Reingold tự viết, chạy trong Web Worker; Readiness Score có unit test.',
    actionLabel: 'Mở Đồ thị tri thức',
  },
]

export type TourSignal =
  | { type: 'search'; query: string }
  | { type: 'audio'; on: boolean }
  | { type: 'timer'; running: boolean }
  | { type: 'route'; path: string }

/** Tín hiệu này hoàn thành bước nào (nếu có). */
export function stepForSignal(signal: TourSignal): TourStepId | null {
  switch (signal.type) {
    case 'search':
      // Gõ ít nhất 3 ký tự có nghĩa là đã thử tìm kiếm thật (không tính gõ nhầm 1 phím)
      return normalizeVi(signal.query).replace(/\s+/g, '').length >= 3 ? 'search' : null
    case 'audio':
      return signal.on ? 'audio' : null
    case 'timer':
      return signal.running ? 'audio' : null
    case 'route':
      if (signal.path.startsWith('/reader')) return 'reader'
      if (signal.path.startsWith('/graph') || signal.path.startsWith('/analytics')) return 'graph'
      return null
  }
}

export const TourStateSchema = z.object({
  status: z.enum(['active', 'dismissed', 'finished']),
  done: z.array(TourStepIdSchema),
  startedAt: z.number().nullable(),
  finishedAt: z.number().nullable(),
})
export type TourState = z.infer<typeof TourStateSchema>

export const INITIAL_TOUR: TourState = { status: 'active', done: [], startedAt: null, finishedAt: null }

export function parseTourState(raw: string | null): TourState {
  if (!raw) return INITIAL_TOUR
  try {
    const parsed = TourStateSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : INITIAL_TOUR
  } catch {
    return INITIAL_TOUR // JSON hỏng (sửa tay)
  }
}

/**
 * Áp một tín hiệu. Trả về CHÍNH object cũ nếu không có gì đổi — nhờ vậy store biết
 * khỏi ghi localStorage / re-render với mỗi phím gõ.
 */
export function applySignal(state: TourState, signal: TourSignal, now: number): TourState {
  if (state.status !== 'active') return state
  const step = stepForSignal(signal)
  if (!step || state.done.includes(step)) return state
  const done = TOUR_STEPS.map((s) => s.id).filter((id) => id === step || state.done.includes(id))
  const finished = done.length === TOUR_STEPS.length
  return {
    status: finished ? 'finished' : 'active',
    done,
    startedAt: state.startedAt ?? now,
    finishedAt: finished ? now : null,
  }
}

/** Bước đang chờ = bước đầu tiên chưa xong; null khi đã xong hết. */
export function currentStep(state: TourState): TourStep | null {
  return TOUR_STEPS.find((s) => !state.done.includes(s.id)) ?? null
}

/** Bắt đầu đếm giờ (lần đầu thẻ tour hiện ra). */
export function startTour(state: TourState, now: number): TourState {
  return state.status === 'active' && state.startedAt === null ? { ...state, startedAt: now } : state
}

export function restartTour(now: number): TourState {
  return { status: 'active', done: [], startedAt: now, finishedAt: null }
}

/** Tắt thẻ tour (đang làm dở hoặc đã xong). Giữ lại `done`/thời gian để mở lại vẫn thấy. */
export function dismissTour(state: TourState): TourState {
  return state.status === 'dismissed' ? state : { ...state, status: 'dismissed' }
}

export const SOURCE_URL = 'https://github.com/thanhlampro1012/Studying-Journey-OS'

/** Thời gian hoàn thành (giây, làm tròn), hoặc null nếu chưa xong. */
export function tourDurationSeconds(state: TourState): number | null {
  if (state.finishedAt === null || state.startedAt === null) return null
  return Math.max(1, Math.round((state.finishedAt - state.startedAt) / 1000))
}
