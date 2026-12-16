import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { localizeTimer, nextRev, shiftTimer, shouldApply, type FocusSyncMessage } from '@/features/focus-studio/lib/focusSync'
import { startTimer, pauseTimer, finishTimer } from '@/features/focus-studio/lib/timer'

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
})

const { useFocusStore, setFocusBroadcaster } = await import('@/features/focus-studio/focusStore')
const { startFocusRealtime } = await import('@/features/focus-studio/realtime/focusRealtime')
const { getDeviceId } = await import('@/lib/deviceId')

const MIN = 60_000
const T0 = 1_800_000_000_000
const OTHER = 'device-other-0001'

function remote(timer: FocusSyncMessage['timer'], extra: Partial<FocusSyncMessage> = {}): FocusSyncMessage {
  return {
    deviceId: OTHER,
    owner: OTHER,
    rev: T0 + 1,
    sentAt: T0,
    timer,
    config: { mode: 'pomodoro', focusMinutes: 50, breakMinutes: 10 },
    subjectId: 'sub_net',
    presetName: null,
    ...extra,
  }
}

describe('focusSync — hàm thuần', () => {
  it('nextRev luôn tăng, bám theo giờ thật', () => {
    expect(nextRev(0, T0)).toBe(T0)
    expect(nextRev(T0 + 500, T0)).toBe(T0 + 501) // giờ máy này chậm hơn rev đã thấy -> vẫn tăng
  })

  it('shouldApply: rev mới hơn thì nhận, tin của chính mình thì bỏ, hòa thì deviceId lớn hơn thắng', () => {
    expect(shouldApply({ rev: 5, deviceId: 'b' }, { rev: 6, deviceId: 'a' })).toBe(true)
    expect(shouldApply({ rev: 6, deviceId: 'b' }, { rev: 5, deviceId: 'a' })).toBe(false)
    expect(shouldApply({ rev: 9, deviceId: 'a' }, { rev: 10, deviceId: 'a' })).toBe(false)
    expect(shouldApply({ rev: 5, deviceId: 'a' }, { rev: 5, deviceId: 'b' })).toBe(true)
    expect(shouldApply({ rev: 5, deviceId: 'b' }, { rev: 5, deviceId: 'a' })).toBe(false)
  })

  it('shiftTimer dời mọi mốc tuyệt đối, giữ nguyên thời lượng', () => {
    const running = startTimer({ mode: 'pomodoro', minutes: 25 }, T0)
    expect(shiftTimer(running, 3000)).toMatchObject({ startedAt: T0 + 3000, resumedAt: T0 + 3000, endTimestamp: T0 + 25 * MIN + 3000 })
    const paused = pauseTimer(running, T0 + MIN)
    expect(shiftTimer(paused, -1000)).toMatchObject({ status: 'paused', startedAt: T0 - 1000, elapsedMs: MIN })
    const done = finishTimer(running, T0 + 2 * MIN)
    expect(shiftTimer(done, 10)).toMatchObject({ endedAt: T0 + 2 * MIN + 10 })
    expect(shiftTimer({ status: 'idle' }, 5)).toEqual({ status: 'idle' })
  })

  it('localizeTimer: máy nhận chạy nhanh 2s -> mốc kết thúc dời 2s; lệch vô lý (>12h) thì không dời', () => {
    const msg = remote(startTimer({ mode: 'pomodoro', minutes: 25 }, T0))
    expect(localizeTimer(msg, T0 + 2000)).toMatchObject({ endTimestamp: T0 + 25 * MIN + 2000 })
    expect(localizeTimer(msg, T0 + 48 * 60 * MIN)).toMatchObject({ endTimestamp: T0 + 25 * MIN })
  })
})

describe('focusStore — Realtime Pomodoro', () => {
  const sent: FocusSyncMessage[] = []
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(T0)
    setFocusBroadcaster(null)
    useFocusStore.setState({ rev: 0, owner: null, pendingLog: null, timer: { status: 'idle' }, subjectId: null, config: { mode: 'pomodoro', focusMinutes: 25, breakMinutes: 5 } })
    sent.length = 0
    setFocusBroadcaster((m) => sent.push(m))
  })
  afterEach(() => {
    setFocusBroadcaster(null)
    vi.useRealTimers()
  })

  it('bấm Start -> phát trạng thái mới, máy này là chủ phiên', () => {
    useFocusStore.getState().start()
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ deviceId: getDeviceId(), owner: getDeviceId(), rev: T0, timer: { status: 'running' } })
  })

  it('nhận Start từ máy khác -> chạy theo, cùng môn + cấu hình; tin cũ đến muộn bị bỏ', () => {
    const running = startTimer({ mode: 'pomodoro', minutes: 50 }, T0)
    useFocusStore.getState().applyRemote(remote(running), T0)
    expect(useFocusStore.getState()).toMatchObject({ timer: { status: 'running' }, subjectId: 'sub_net', owner: OTHER, config: { focusMinutes: 50 } })
    useFocusStore.getState().applyRemote(remote({ status: 'idle' }, { rev: T0 }), T0) // rev cũ hơn
    expect(useFocusStore.getState().timer.status).toBe('running')
    expect(sent).toHaveLength(0) // nhận tin không phát lại -> không có vòng lặp vô tận
  })

  it('hết giờ phiên của máy khác -> chỉ về idle, KHÔNG mở Micro-Log (máy chủ phiên mới ghi nhật ký)', () => {
    useFocusStore.getState().applyRemote(remote(startTimer({ mode: 'pomodoro', minutes: 25 }, T0)), T0)
    useFocusStore.getState().tick(T0 + 26 * MIN)
    expect(useFocusStore.getState()).toMatchObject({ timer: { status: 'idle' }, pendingLog: null })
  })

  it('máy khác bấm "Xong" phiên do máy NÀY bắt đầu -> máy này mở Micro-Log', () => {
    useFocusStore.getState().start()
    const mine = useFocusStore.getState().timer
    const done = finishTimer(mine, T0 + 30 * MIN)
    useFocusStore.getState().applyRemote(remote(done, { owner: getDeviceId(), rev: T0 + 30 * MIN, sentAt: T0 + 30 * MIN }), T0 + 30 * MIN)
    expect(useFocusStore.getState().pendingLog).toMatchObject({ actualMinutes: 25, subjectId: 'sub_net' })
  })

  it('đang điền Micro-Log mà máy khác bắt đầu phiên mới -> đóng Micro-Log không hủy phiên mới', () => {
    useFocusStore.getState().start()
    useFocusStore.getState().tick(T0 + 25 * MIN)
    expect(useFocusStore.getState().pendingLog).not.toBeNull()
    useFocusStore.getState().applyRemote(remote(startTimer({ mode: 'pomodoro', minutes: 25 }, T0 + 26 * MIN), { rev: T0 + 26 * MIN, sentAt: T0 + 26 * MIN }), T0 + 26 * MIN)
    useFocusStore.getState().clearPendingLog()
    expect(useFocusStore.getState()).toMatchObject({ pendingLog: null, timer: { status: 'running' } })
  })
})

describe('startFocusRealtime — với đường truyền giả', () => {
  afterEach(() => setFocusBroadcaster(null))

  function fakeTransport() {
    const out: { event: string; payload: unknown }[] = []
    let handlers: Parameters<Parameters<typeof startFocusRealtime>[0]['connect']>[0] | null = null
    let closed = false
    return {
      out,
      receive: (event: 'state' | 'hello', payload: unknown) => handlers?.onMessage(event, payload),
      ready: () => handlers?.onReady(),
      closed: () => closed,
      transport: {
        send: (event: 'state' | 'hello', payload: unknown) => void out.push({ event, payload }),
        connect: (h: NonNullable<typeof handlers>) => {
          handlers = h
          return () => void (closed = true)
        },
      },
    }
  }

  beforeEach(() => {
    useFocusStore.setState({ rev: 0, owner: null, pendingLog: null, timer: { status: 'idle' }, subjectId: null, config: { mode: 'pomodoro', focusMinutes: 25, breakMinutes: 5 } })
  })

  it('kết nối xong thì hỏi "hello"; máy đang chạy phiên thì trả lời trạng thái, idle thì im lặng', () => {
    const t = fakeTransport()
    const stop = startFocusRealtime(t.transport, useFocusStore, () => T0)
    t.ready()
    expect(t.out).toEqual([{ event: 'hello', payload: {} }])
    t.receive('hello', null)
    expect(t.out).toHaveLength(1) // idle
    useFocusStore.setState({ timer: startTimer({ mode: 'pomodoro', minutes: 25 }, T0) })
    t.receive('hello', null)
    expect(t.out[1]).toMatchObject({ event: 'state', payload: { timer: { status: 'running' } } })
    stop()
    expect(t.closed()).toBe(true)
  })

  it('tin sai hình dạng bị bỏ qua; tin hợp lệ được áp; ngắt kết nối thì thôi phát', () => {
    const t = fakeTransport()
    const stop = startFocusRealtime(t.transport, useFocusStore, () => T0)
    t.receive('state', { timer: 'rác' })
    expect(useFocusStore.getState().timer.status).toBe('idle')
    t.receive('state', remote(startTimer({ mode: 'pomodoro', minutes: 25 }, T0)))
    expect(useFocusStore.getState().timer.status).toBe('running')
    stop()
    useFocusStore.getState().pause()
    expect(t.out.filter((m) => m.event === 'state')).toHaveLength(0)
  })

  it('kênh đã đóng không thể đọc hoặc thay đổi phiên của tài khoản mới', () => {
    const t = fakeTransport()
    const stop = startFocusRealtime(t.transport, useFocusStore, () => T0)
    stop()
    useFocusStore.setState({ timer: startTimer({ mode: 'pomodoro', minutes: 25 }, T0) })
    t.ready()
    t.receive('hello', {})
    t.receive('state', remote({ status: 'idle' }))
    expect(t.out).toEqual([])
    expect(useFocusStore.getState().timer.status).toBe('running')
  })

  it('hai chiều khi nối lại: máy đang mở nhận thao tác offline, bỏ qua bản cũ và trả về bản mới', () => {
    const t = fakeTransport()
    const stop = startFocusRealtime(t.transport, useFocusStore, () => T0)
    const timer = startTimer({ mode: 'pomodoro', minutes: 25 }, T0)
    useFocusStore.setState({ rev: T0, timer, owner: OTHER })
    t.receive('hello', remote(pauseTimer(timer, T0 + MIN)))
    expect(useFocusStore.getState().timer.status).toBe('paused')
    expect(t.out).toEqual([])
    t.receive('hello', remote(timer, { rev: T0 }))
    expect(t.out).toMatchObject([{ event: 'state', payload: { rev: T0 + 1, timer: { status: 'paused' } } }])
    stop()
  })
})
