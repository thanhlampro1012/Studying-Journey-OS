/**
 * OfflineRepository — bọc SupabaseRepository mà KHÔNG đổi interface `IRepository`:
 * UI và hook TanStack Query không biết dữ liệu đang chờ trong hàng đợi hay đã lên server.
 * Nhóm offline: ghi chú, phiên tập trung, chấm thẻ, cập nhật lỗi sai. Phần còn lại đi thẳng server.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DataMode, IRepository } from '@/repositories/IRepository'
import { createMutationStore, type MutationStore } from './mutationStore'
import { createOfflineNotes } from './offline/offlineNotes'
import { createOfflineCards, createOfflineFocusSessions, createOfflineMistakes } from './offline/offlineStudy'
import { createSupabaseApplier } from './supabaseApplier'
import { SyncEngine, type ApplyResult, type SyncSnapshot } from './syncEngine'
import type { QueuedMutation } from './lib/mutation'
import type { SyncQueue } from './offline/readCache'

export class OfflineRepository implements IRepository {
  readonly mode: DataMode = 'cloud'
  readonly profile: IRepository['profile']
  readonly subjects: IRepository['subjects']
  readonly algoProblems: IRepository['algoProblems']
  readonly exams: IRepository['exams']
  readonly notes: IRepository['notes']
  readonly focusSessions: IRepository['focusSessions']
  readonly cards: IRepository['cards']
  readonly mistakes: IRepository['mistakes']
  /** `updated_at` của server theo id ghi chú (mốc phát hiện xung đột). */
  private readonly noteStamps = new Map<string, string>()

  constructor(inner: IRepository, queue: SyncQueue) {
    this.profile = inner.profile
    this.subjects = inner.subjects
    this.algoProblems = inner.algoProblems
    this.exams = inner.exams
    this.notes = createOfflineNotes(inner.notes, queue, this.noteStamps)
    this.focusSessions = createOfflineFocusSessions(inner.focusSessions, queue)
    this.cards = createOfflineCards(inner.cards, queue)
    this.mistakes = createOfflineMistakes(inner.mistakes, queue)
  }

  /** Engine báo một mutation đã lên server: cập nhật mốc để lần sửa sau không bị coi là xung đột. */
  handleApplied(m: QueuedMutation, r: ApplyResult): void {
    if (m.entity !== 'notes') return
    if (r.kind === 'applied' && r.serverUpdatedAt) this.noteStamps.set(m.recordId, r.serverUpdatedAt)
    else if (r.kind !== 'applied' || m.op === 'delete') this.noteStamps.delete(m.recordId)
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
  let repository: OfflineRepository | null = null
  const engine = new SyncEngine({
    store,
    apply: createSupabaseApplier(client, inner, requireUserId),
    onSnapshot: hooks.onSnapshot,
    onApplied: (m, r) => {
      repository?.handleApplied(m, r)
      hooks.onApplied?.(m, r)
    },
  })
  repository = new OfflineRepository(inner, engine)
  return { repository, engine, store }
}
