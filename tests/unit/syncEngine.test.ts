import { describe, expect, it, vi } from 'vitest'
import { RemoteError } from '@/repositories/supabase/unwrap'
import type { QueuedMutation } from '@/sync/lib/mutation'
import { createMutationStore } from '@/sync/mutationStore'
import { SyncEngine, type ApplyResult, type SyncSnapshot } from '@/sync/syncEngine'

let counter = 0

/** Engine với đồng hồ, mạng, hẹn giờ giả: test hoàn toàn tất định. */
function setup(apply: (m: QueuedMutation) => Promise<ApplyResult>) {
  const store = createMutationStore(`sync-test-${++counter}`)
  const clock = { t: Date.UTC(2027, 0, 1, 8) }
  const net = { online: true }
  const timers: { fn: () => void; at: number }[] = []
  const snapshots: SyncSnapshot[] = []
  const applied: QueuedMutation[] = []
  const engine = new SyncEngine({
    store,
    apply,
    now: () => new Date(clock.t),
    isOnline: () => net.online,
    random: () => 0,
    schedule: (fn, ms) => {
      const timer = { fn, at: clock.t + ms }
      timers.push(timer)
      return () => timers.splice(timers.indexOf(timer), 1)
    },
    onSnapshot: (s) => snapshots.push(s),
    onApplied: (m) => applied.push(m),
  })
  /** Tua đồng hồ và chạy các hẹn giờ đã tới hạn. */
  async function advance(ms: number) {
    clock.t += ms
    for (const timer of timers.filter((x) => x.at <= clock.t)) {
      timers.splice(timers.indexOf(timer), 1)
      timer.fn()
    }
    await engine.flush()
  }
  return { store, engine, net, clock, snapshots, applied, advance }
}

const note = (recordId: string, payload: Record<string, unknown> = { title: recordId }) =>
  ({ entity: 'notes', op: 'insert', recordId, payload: { id: recordId, ...payload } }) as const

describe('SyncEngine', () => {
  it('dừng phiên trong lúc chờ phản hồi thì không gửi tiếp hoặc báo trạng thái sang phiên mới', async () => {
    const sent: string[] = []
    let stop = () => {}
    const { engine, net, snapshots, applied } = setup(async (m) => {
      sent.push(m.recordId)
      stop()
      return { kind: 'applied' }
    })
    net.online = false
    await engine.enqueue(note('a'))
    await engine.enqueue(note('b'))
    await engine.flush()
    net.online = true
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('document', new EventTarget())
    try {
      stop = engine.start()
      await engine.flush()
      expect(sent).toEqual(['a'])
      expect(applied).toEqual([])
      expect(snapshots.at(-1)?.state).toBe('syncing')
      expect((await engine.pendingMutations()).map((m) => m.recordId)).toEqual(['a', 'b'])
    } finally {
      stop()
      vi.unstubAllGlobals()
    }
  })

  it('gửi theo đúng thứ tự ghi (FIFO) rồi xóa khỏi hàng đợi', async () => {
    const sent: string[] = []
    const { engine, store } = setup(async (m) => {
      sent.push(m.recordId)
      return { kind: 'applied' }
    })
    await engine.enqueue(note('a'))
    await engine.enqueue(note('b'))
    await engine.enqueue(note('c'))
    await engine.flush()
    expect(sent).toEqual(['a', 'b', 'c'])
    expect(await store.all()).toEqual([])
  })

  it('offline: giữ nguyên hàng đợi, có mạng lại thì gửi hết', async () => {
    const sent: string[] = []
    const { engine, store, net, snapshots } = setup(async (m) => {
      sent.push(m.recordId)
      return { kind: 'applied' }
    })
    net.online = false
    await engine.enqueue(note('a'))
    await engine.flush()
    expect(sent).toEqual([])
    expect(snapshots.at(-1)).toMatchObject({ state: 'offline', pending: 1 })
    net.online = true
    await engine.flush()
    expect(sent).toEqual(['a'])
    expect(await store.all()).toHaveLength(0)
    expect(snapshots.at(-1)).toMatchObject({ state: 'idle', pending: 0 })
  })

  it('lỗi mạng -> backoff 2s, 4s... rồi thành công; không gửi vượt mutation đang lỗi', async () => {
    let failures = 2
    const sent: string[] = []
    const { engine, store, advance } = setup(async (m) => {
      if (m.recordId === 'a' && failures-- > 0) throw new TypeError('Failed to fetch')
      sent.push(m.recordId)
      return { kind: 'applied' }
    })
    await engine.enqueue(note('a'))
    await engine.enqueue(note('b'))
    await engine.flush()
    expect(sent).toEqual([]) // 'b' KHÔNG được gửi trước 'a'
    expect((await store.all())[0]).toMatchObject({ retryCount: 1, lastError: 'Failed to fetch' })
    await advance(1999)
    expect(sent).toEqual([])
    await advance(1) // tròn 2s
    expect((await store.all())[0]?.retryCount).toBe(2)
    await advance(4000)
    expect(sent).toEqual(['a', 'b'])
  })

  it('lỗi 4xx -> đánh dấu failed, gửi tiếp mutation sau; Thử lại / Bỏ', async () => {
    let reject = true
    const sent: string[] = []
    const { engine, store, snapshots } = setup(async (m) => {
      if (m.recordId === 'bad' && reject) throw new RemoteError('violates row-level security', 403, '42501')
      sent.push(m.recordId)
      return { kind: 'applied' }
    })
    await engine.enqueue(note('bad'))
    await engine.enqueue(note('ok'))
    await engine.flush()
    expect(sent).toEqual(['ok'])
    expect(snapshots.at(-1)).toMatchObject({ failed: 1, pending: 0 })
    reject = false
    await engine.retryFailed()
    expect(sent).toEqual(['ok', 'bad'])
    expect(await store.all()).toEqual([])

    reject = true
    await engine.enqueue(note('bad'))
    await engine.flush()
    await engine.discardFailed()
    expect(await store.all()).toEqual([])
  })

  it('gộp: sửa nhiều lần lúc offline = gửi một lần; tạo rồi xóa = không gửi gì', async () => {
    const sent: QueuedMutation[] = []
    const { engine, net } = setup(async (m) => {
      sent.push(m)
      return { kind: 'applied' }
    })
    net.online = false
    await engine.enqueue(note('a', { title: 'v1' }))
    for (const title of ['v2', 'v3', 'v4']) await engine.enqueue({ entity: 'notes', op: 'update', recordId: 'a', payload: { title } })
    await engine.enqueue(note('tmp'))
    await engine.enqueue({ entity: 'notes', op: 'delete', recordId: 'tmp', payload: {} })
    net.online = true
    await engine.flush()
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ op: 'insert', payload: { id: 'a', title: 'v4' } })
  })

  it('không gộp vào mutation ĐANG gửi (tránh mất thay đổi khi phản hồi về sau)', async () => {
    let release: () => void = () => {}
    let markStarted: () => void = () => {}
    const started = new Promise<void>((r) => (markStarted = r))
    const sent: Record<string, unknown>[] = []
    const { engine } = setup(async (m) => {
      if (sent.length === 0) {
        const held = new Promise<void>((r) => (release = r))
        markStarted()
        await held
      }
      sent.push(m.payload)
      return { kind: 'applied' }
    })
    await engine.enqueue({ entity: 'notes', op: 'update', recordId: 'a', payload: { title: 'v1' } })
    await started // engine ĐANG gửi v1
    await engine.enqueue({ entity: 'notes', op: 'update', recordId: 'a', payload: { title: 'v2' } })
    release()
    await engine.flush()
    expect(sent).toEqual([{ title: 'v1' }, { title: 'v2' }])
  })

  it('update được server nhận -> các update chờ sau của cùng ghi chú đổi sang mốc updated_at mới', async () => {
    const bases: (string | null)[] = []
    let gate: () => void = () => {}
    // Chờ đúng lúc mutation đầu ĐANG gửi (không đoán bằng setTimeout: máy bận thì đoán sai -> treo test)
    let markStarted: () => void = () => {}
    const started = new Promise<void>((r) => (markStarted = r))
    const { engine } = setup(async (m) => {
      bases.push(m.baseUpdatedAt)
      if (bases.length === 1) {
        const held = new Promise<void>((r) => (gate = r))
        markStarted()
        await held
        return { kind: 'applied', serverUpdatedAt: 'T2' }
      }
      return { kind: 'applied', serverUpdatedAt: 'T3' }
    })
    await engine.enqueue({ entity: 'notes', op: 'update', recordId: 'a', payload: { contentMd: '1' }, baseUpdatedAt: 'T1' })
    await started
    await engine.enqueue({ entity: 'notes', op: 'update', recordId: 'a', payload: { contentMd: '2' }, baseUpdatedAt: 'T1' })
    gate()
    await engine.flush()
    expect(bases).toEqual(['T1', 'T2']) // không bị coi là xung đột với chính mình
  })

  it('hàng đợi còn nguyên khi "tải lại trang" (store mới cùng tên)', async () => {
    const name = `sync-persist-${++counter}`
    const first = createMutationStore(name)
    const engine = new SyncEngine({ store: first, apply: async () => ({ kind: 'applied' }), isOnline: () => false })
    await engine.enqueue(note('a'))
    const reopened = createMutationStore(name)
    expect((await reopened.all()).map((m) => m.recordId)).toEqual(['a'])
  })
})
