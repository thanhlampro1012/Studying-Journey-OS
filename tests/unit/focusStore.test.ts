import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { audioEngine } from '@/lib/audioEngine'
import { mergePersisted } from '@/features/focus-studio/focusPersistence'
import { DEFAULT_PRESETS } from '@/features/focus-studio/presets'

// Store dùng localStorage -> giả lập bộ nhớ đơn giản cho môi trường Node
const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
})

const { openFocusWorkspace, useFocusStore } = await import('@/features/focus-studio/focusStore')
const MIN = 60_000
const T0 = 1_800_000_000_000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
  openFocusWorkspace('personal')
  useFocusStore.getState().cancel()
  useFocusStore.getState().setConfig({ mode: 'pomodoro', focusMinutes: 25, breakMinutes: 5 })
})
afterEach(() => vi.useRealTimers())

describe('focusStore', () => {
  it('hết giờ -> mở Micro-Log với số phút thực học và giờ kết thúc chính xác', () => {
    const s = useFocusStore.getState()
    s.setSubject('sub_net')
    s.start()
    useFocusStore.getState().tick(T0 + 31 * MIN) // tab ngủ, tick trễ 6 phút
    const { pendingLog, timer } = useFocusStore.getState()
    expect(timer.status).toBe('finished')
    expect(pendingLog).toMatchObject({
      subjectId: 'sub_net',
      plannedMinutes: 25,
      actualMinutes: 25,
      startedAt: T0,
      endedAt: T0 + 25 * MIN,
      audioMix: null,
    })
  })

  it('phiên dưới 1 phút không ghi nhật ký', () => {
    useFocusStore.getState().start()
    vi.setSystemTime(T0 + 30_000)
    useFocusStore.getState().finish()
    expect(useFocusStore.getState()).toMatchObject({ pendingLog: null, timer: { status: 'idle' } })
  })

  it('hết giờ nghỉ -> về idle, không mở Micro-Log', () => {
    useFocusStore.getState().startBreak()
    useFocusStore.getState().tick(T0 + 5 * MIN)
    expect(useFocusStore.getState()).toMatchObject({ pendingLog: null, timer: { status: 'idle' } })
  })

  it('applyPreset đặt thời lượng, bộ trộn âm thanh và Zen Mode trong 1 cú bấm', () => {
    const preset = DEFAULT_PRESETS[0]!
    // Node không có AudioContext -> thay lời gọi phát nhạc bằng mock
    const play = vi.spyOn(audioEngine, 'play').mockResolvedValue()
    useFocusStore.getState().applyPreset(preset)
    expect(useFocusStore.getState()).toMatchObject({
      activePresetId: 'preset_late_night',
      config: { focusMinutes: 50, breakMinutes: 10 },
      zenMode: true,
      audioOn: true,
    })
    expect(play).toHaveBeenCalledWith(preset.audioMix)
    // Chỉnh tay thời lượng -> không còn là preset
    useFocusStore.getState().setConfig({ focusMinutes: 30 })
    expect(useFocusStore.getState().activePresetId).toBeNull()
  })

  it('lưu trạng thái timer vào localStorage để mở lại app vẫn chạy tiếp', () => {
    useFocusStore.getState().start()
    openFocusWorkspace('guest')
    expect(useFocusStore.getState().timer.status).toBe('idle')
    openFocusWorkspace('personal')
    expect(useFocusStore.getState().timer).toMatchObject({ status: 'running', endTimestamp: T0 + 25 * MIN })
  })

  it('nhật ký chờ lưu chỉ được mở lại đúng tài khoản, kể cả khi dữ liệu tài khoản khác hỏng', () => {
    openFocusWorkspace('cloud:A')
    useFocusStore.getState().setSubject('sub_net')
    useFocusStore.getState().start()
    useFocusStore.getState().tick(T0 + 25 * MIN)
    memory.set('studyos.focusDock:cloud:B', '{')
    openFocusWorkspace('cloud:B')
    expect(useFocusStore.getState()).toMatchObject({ timer: { status: 'idle' }, rev: 0, subjectId: null, pendingLog: null })
    openFocusWorkspace('cloud:A')
    expect(useFocusStore.getState().pendingLog).toMatchObject({ subjectId: 'sub_net', actualMinutes: 25 })
  })
})

describe('mergePersisted', () => {
  const current = useFocusStore.getState()
  it('bỏ qua dữ liệu hỏng/không hợp lệ thay vì crash', () => {
    expect(mergePersisted({ timer: { status: 'running' } }, current)).toBe(current)
    expect(mergePersisted('rác', current)).toBe(current)
  })
})
