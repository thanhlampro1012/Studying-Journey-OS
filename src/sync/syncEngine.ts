/**
 * Sync Engine: đẩy hàng đợi mutation lên server theo đúng thứ tự.
 *
 * - Gửi lần lượt từng mutation (FIFO). Lỗi mạng / 5xx / 429 -> chờ theo exponential backoff rồi thử lại,
 *   và DỪNG lượt gửi (mạng đang hỏng thì gửi tiếp cũng hỏng; dừng còn giữ đúng thứ tự).
 * - Lỗi không thử lại được (4xx: dữ liệu sai, RLS chặn) -> đánh dấu `failed`, gửi tiếp mutation sau.
 * - Tự chạy khi: có mạng lại (`online`), tab hiện lại, định kỳ, và ngay sau mỗi lần ghi.
 * Mọi phụ thuộc (store, hàm gửi, đồng hồ, hẹn giờ) truyền vào -> test được không cần mạng/trình duyệt.
 */
import { isRetryableError } from '@/repositories/supabase/unwrap'
import { backoffDelay, newMutation, type QueuedMutation } from './lib/mutation'
import type { MutationStore } from './mutationStore'

export type ApplyResult =
  | { kind: 'applied'; serverUpdatedAt?: string }
  /** Bản ghi đã bị xóa ở nơi khác -> bỏ mutation. */
  | { kind: 'gone' }
  /** Ghi chú bị sửa ở thiết bị khác: bản của client đã được lưu thành bản sao. */
  | { kind: 'conflict-copy'; copyId: string; title: string }

export type Applier = (m: QueuedMutation) => Promise<ApplyResult>

export interface SyncSnapshot {
  pending: number
  failed: number
  state: 'idle' | 'syncing' | 'waiting' | 'offline'
  lastError: string | null
  lastSyncedAt: number | null
}

export interface SyncEngineDeps {
  store: MutationStore
  apply: Applier
  now?: () => Date
  isOnline?: () => boolean
  /** Hẹn chạy lại sau `ms`; trả về hàm hủy. */
  schedule?: (fn: () => void, ms: number) => () => void
  random?: () => number
  onSnapshot?: (s: SyncSnapshot) => void
  onApplied?: (m: QueuedMutation, r: ApplyResult) => void
}

export class SyncEngine {
  private running: Promise<void> | null = null
  private again = false
  private inFlightSeq: number | null = null
  private cancelTimer: (() => void) | null = null
  private lastSyncedAt: number | null = null
  private lastError: string | null = null
  private readonly now: () => Date
  private readonly isOnline: () => boolean
  private readonly schedule: (fn: () => void, ms: number) => () => void
  private readonly random: () => number

  constructor(private readonly deps: SyncEngineDeps) {
    this.now = deps.now ?? (() => new Date())
    this.isOnline = deps.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine)
    this.schedule =
      deps.schedule ??
      ((fn, ms) => {
        const t = setTimeout(fn, ms)
        return () => clearTimeout(t)
      })
    this.random = deps.random ?? Math.random
  }

  /** Thêm một thay đổi vào hàng đợi rồi thử gửi ngay. */
  async enqueue(input: Parameters<typeof newMutation>[0]): Promise<QueuedMutation> {
    const m = newMutation(input, this.now())
    await this.deps.store.enqueue(m, this.inFlightSeq)
    void this.flush()
    return m
  }

  pendingMutations(): Promise<QueuedMutation[]> {
    return this.deps.store.all()
  }

  /** Gửi hết những gì đến hạn. Gọi chồng nhau thì chỉ chạy một lượt (và chạy lại một lần nếu có việc mới). */
  flush(): Promise<void> {
    if (this.running) {
      this.again = true
      return this.running
    }
    // Một promise bao cả các lượt chạy lại -> await flush() chỉ xong khi hàng đợi thật sự đã xử lý hết
    this.running = (async () => {
      try {
        do {
          this.again = false
          await this.loop()
        } while (this.again)
      } finally {
        this.running = null
      }
    })()
    return this.running
  }

  private async loop(): Promise<void> {
    this.cancelTimer?.()
    this.cancelTimer = null
    for (;;) {
      if (!this.isOnline()) return this.emit('offline')
      const m = await this.deps.store.next()
      if (!m || m.seq === undefined) {
        return this.emit('idle')
      }
      const wait = m.nextAttemptAt - this.now().getTime()
      if (wait > 0) {
        this.cancelTimer = this.schedule(() => void this.flush(), wait)
        return this.emit('waiting')
      }
      this.inFlightSeq = m.seq
      await this.emit('syncing')
      try {
        const result = await this.deps.apply(m)
        await this.deps.store.remove(m.seq)
        if (result.kind === 'applied' && result.serverUpdatedAt) await this.deps.store.rebase(m.recordId, m.baseUpdatedAt, result.serverUpdatedAt)
        this.lastSyncedAt = this.now().getTime()
        this.lastError = null
        this.deps.onApplied?.(m, result)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        this.lastError = message
        if (isRetryableError(error)) {
          const delay = backoffDelay(m.retryCount, this.random())
          await this.deps.store.update(m.seq, { retryCount: m.retryCount + 1, nextAttemptAt: this.now().getTime() + delay, lastError: message })
          this.cancelTimer = this.schedule(() => void this.flush(), delay)
          return this.emit('waiting')
        }
        await this.deps.store.update(m.seq, { status: 'failed', lastError: message })
      } finally {
        this.inFlightSeq = null
      }
    }
  }

  /** Gửi lại các mutation lỗi (người dùng bấm "Thử lại"). */
  async retryFailed(): Promise<void> {
    for (const m of await this.deps.store.all()) {
      if (m.status === 'failed' && m.seq !== undefined) {
        await this.deps.store.update(m.seq, { status: 'pending', retryCount: 0, nextAttemptAt: this.now().getTime() })
      }
    }
    await this.flush()
  }

  /** Bỏ các mutation lỗi (người dùng chấp nhận mất thay đổi đó). */
  async discardFailed(): Promise<void> {
    for (const m of await this.deps.store.all()) if (m.status === 'failed' && m.seq !== undefined) await this.deps.store.remove(m.seq)
    await this.emit('idle')
  }

  /** Gắn các sự kiện trình duyệt. Trả về hàm gỡ. */
  start(intervalMs = 30_000): () => void {
    const kick = () => void this.flush()
    const onVisible = () => document.visibilityState === 'visible' && kick()
    window.addEventListener('online', kick)
    window.addEventListener('offline', kick)
    document.addEventListener('visibilitychange', onVisible)
    const timer = setInterval(kick, intervalMs)
    kick()
    return () => {
      window.removeEventListener('online', kick)
      window.removeEventListener('offline', kick)
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(timer)
      this.cancelTimer?.()
    }
  }

  private async emit(state: SyncSnapshot['state']): Promise<void> {
    if (!this.deps.onSnapshot) return
    const all = await this.deps.store.all()
    this.deps.onSnapshot({
      pending: all.filter((m) => m.status === 'pending').length,
      failed: all.filter((m) => m.status === 'failed').length,
      state,
      lastError: this.lastError,
      lastSyncedAt: this.lastSyncedAt,
    })
  }
}
