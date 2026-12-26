/**
 * OfflineRepository — bọc SupabaseRepository mà KHÔNG đổi interface `IRepository`:
 * UI và hook TanStack Query không biết dữ liệu đang chờ trong hàng đợi hay đã lên server.
 * Nhóm offline: môn học, đầu việc, ghi chú, phiên tập trung, thẻ ôn, lượt thi và lỗi sai.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DataMode, IRepository } from '@/repositories/IRepository'
import { createMutationStore, type MutationStore } from './mutationStore'
import { createOfflineNotes } from './offline/offlineNotes'
import { createOfflineAlgo } from './offline/offlineAlgo'
import { createOfflineExams } from './offline/offlineExams'
import { createOfflineCards, createOfflineFocusSessions, createOfflineMistakes } from './offline/offlineStudy'
import { createOfflineTasks } from './offline/offlineTasks'
import { createOfflineSubjects } from './offline/offlineSubjects'
import { createOfflineTimetable } from './offline/offlineTimetable'
import { createSupabaseApplier } from './supabaseApplier'
import { SyncEngine, type ApplyResult, type SyncSnapshot } from './syncEngine'
import type { QueuedMutation } from './lib/mutation'
import type { ReadStore, SyncQueue } from './offline/readCache'
import { createReadStore } from './readStore'
import { createLocalSearch } from '@/repositories/localSearch'
import { RemoteError, SessionChangedError, isRetryableError } from '@/repositories/supabase/unwrap'

export class OfflineRepository implements IRepository {
  readonly mode: DataMode = 'cloud'
  readonly profile: IRepository['profile']
  readonly subjects: IRepository['subjects']
  readonly algoProblems: IRepository['algoProblems']
  readonly tasks: IRepository['tasks']
  readonly timetable: IRepository['timetable']
  readonly exams: IRepository['exams']
  readonly notes: IRepository['notes']
  readonly focusSessions: IRepository['focusSessions']
  readonly cards: IRepository['cards']
  readonly mistakes: IRepository['mistakes']
  readonly search: IRepository['search']
  /** `updated_at` của server theo id ghi chú (mốc phát hiện xung đột). */
  private readonly noteStamps = new Map<string, string>()

  /** `store`: bản đệm đọc bền (IndexedDB) — có thì tải lại trang lúc offline vẫn thấy dữ liệu đã đọc. */
  constructor(inner: IRepository, queue: SyncQueue, store?: ReadStore) {
    this.profile = inner.profile
    this.subjects = createOfflineSubjects(inner.subjects, queue, store)
    this.algoProblems = createOfflineAlgo(inner.algoProblems, queue, store)
    this.tasks = createOfflineTasks(inner.tasks, queue, store)
    this.timetable = createOfflineTimetable(inner.timetable, queue, store)
    this.exams = createOfflineExams(inner.exams, queue, store)
    this.notes = createOfflineNotes(inner.notes, queue, this.noteStamps, undefined, store)
    this.focusSessions = createOfflineFocusSessions(inner.focusSessions, queue, store)
    this.cards = createOfflineCards(inner.cards, queue, store)
    this.mistakes = createOfflineMistakes(inner.mistakes, queue, store)
    this.search = createOfflineSearch(inner.search, createLocalSearch(this))
  }

  /** Engine báo một mutation đã lên server: cập nhật mốc để lần sửa sau không bị coi là xung đột. */
  handleApplied(m: QueuedMutation, r: ApplyResult): void {
    if (m.entity !== 'notes') return
    if (r.kind === 'applied' && r.serverUpdatedAt) this.noteStamps.set(m.recordId, r.serverUpdatedAt)
    else if (r.kind !== 'applied' || m.op === 'delete') this.noteStamps.delete(m.recordId)
  }
}

/**
 * Online: tìm trên server (toàn văn, mọi dữ liệu). Mất mạng / server lỗi tạm thời: tìm trên bản đệm
 * cục bộ (ghi chú đã đọc + thay đổi đang chờ gửi) để Ctrl+K không bao giờ trống trơn.
 * 404 = database chưa chạy 004 (chưa có RPC): cũng tìm cục bộ thay vì mất hẳn kết quả nội dung.
 */
export function createOfflineSearch(remote: IRepository['search'], local: IRepository['search']): IRepository['search'] {
  return {
    query: async (text, limit) => {
      try {
        return await remote.query(text, limit)
      } catch (e) {
        const missingRpc = e instanceof RemoteError && e.status === 404
        if (!isRetryableError(e) && !missingRpc) throw e
        return local.query(text, limit)
      }
    },
  }
}

export interface CloudSync {
  repository: OfflineRepository
  engine: SyncEngine
  store: MutationStore
}

export function createCloudSync(
  client: SupabaseClient,
  inner: IRepository,
  /** Mỗi tài khoản một hàng đợi: thay đổi chưa gửi của người A không bao giờ bị gửi bằng phiên của người B. */
  ownerId: string,
  requireUserId: () => Promise<string>,
  hooks: { onSnapshot?: (s: SyncSnapshot) => void; onApplied?: (m: QueuedMutation, r: ApplyResult) => void } = {},
): CloudSync {
  const store = createMutationStore(`studyos-sync-${ownerId}`)
  const apply = createSupabaseApplier(client, inner, async () => ownerId)
  let repository: OfflineRepository | null = null
  const engine = new SyncEngine({
    store,
    async apply(m) {
      // Phiên có thể đổi giữa hai lần gửi, kể cả khi tab cũ vẫn đang mở.
      if (await requireUserId() !== ownerId) throw new SessionChangedError()
      return apply(m)
    },
    onSnapshot: hooks.onSnapshot,
    onApplied: (m, r) => {
      repository?.handleApplied(m, r)
      hooks.onApplied?.(m, r)
    },
  })
  repository = new OfflineRepository(inner, engine, createReadStore(ownerId))
  return { repository, engine, store }
}
