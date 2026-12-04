import { describe, expect, it } from 'vitest'
import { cardTitle, searchCorpus, type SearchCorpus } from '@/lib/workspaceSearch'
import { toSearchHits } from '@/repositories/supabase/supabaseSearch'
import { RemoteError } from '@/repositories/supabase/unwrap'
import { createOfflineSearch } from '@/sync/offlineRepository'
import type { Mistake, Note, Subject } from '@/types/domain'
import type { ReviewCard } from '@/types/cards'
import type { SearchHit } from '@/types/search'

const T = '2027-01-01T08:00:00.000Z'

const note = (id: string, title: string, contentMd = '', tags: string[] = []): Note => ({
  id, subjectId: 's1', title, contentMd, tags, wikiLinks: [], updatedAt: T,
})
const mistake = (id: string, title: string, problemMd: string): Mistake => ({
  id, subjectId: 's1', sourceAttemptId: null, chapterTag: 'Chương 3', title, problemMd,
  wrongApproachMd: null, correctSolutionMd: 'Dùng Dijkstra', rootCause: 'concept_gap', mastered: false, createdAt: T,
})
const card = (id: string, frontMd: string, backMd: string): ReviewCard => ({
  id, subjectId: null, sourceType: 'flashcard', sourceRefId: null, sourcePage: null, frontMd, backMd,
  easeFactor: 2.5, intervalDays: 0, repetitions: 0, nextReviewAt: T, lastReviewedAt: null, createdAt: T,
})
const subject = (id: string, name: string, isArchived = false): Subject => ({
  id, code: null, name, colorHex: '#539bf5', examDate: null, targetChapters: 10, completedChapters: 0, xp: 0, isArchived,
})

const corpus: SearchCorpus = {
  notes: [
    note('n1', 'Định tuyến OSPF', 'OSPF dùng thuật toán Dijkstra để tìm đường đi ngắn nhất.'),
    note('n2', 'Mô hình OSI', 'Bảy tầng: vật lý, liên kết dữ liệu, mạng... Tầng mạng lo định tuyến gói tin.'),
    note('n3', 'Ôn thi giữa kỳ', 'Không liên quan.', ['osi']),
  ],
  mistakes: [mistake('m1', 'Quên cập nhật khoảng cách', 'Cài Bellman-Ford sai điều kiện dừng')],
  cards: [card('c1', 'Giao thức nào định tuyến theo trạng thái liên kết?', 'OSPF'), card('c2', 'TCP bắt tay mấy bước?', 'Ba bước: SYN, SYN-ACK, ACK')],
  subjects: [subject('s1', 'Mạng máy tính'), subject('s2', 'Định tuyến cũ', true)],
}

const ids = (hits: SearchHit[]) => hits.map((h) => h.id)

describe('searchCorpus — tìm toàn workspace phía client', () => {
  it('gõ không dấu khớp tiêu đề trước, thân bài sau (kèm đoạn trích có dấu)', () => {
    const hits = searchCorpus('dinh tuyen', corpus)
    expect(hits[0]?.id).toBe('n1')
    const body = hits.find((h) => h.id === 'n2')
    expect(body?.excerpt).toContain('định tuyến')
    expect(body!.score).toBeLessThan(hits[0]!.score)
  })

  it('tìm cả lỗi sai (thân bài) và thẻ (mặt sau)', () => {
    expect(ids(searchCorpus('bellman', corpus))).toEqual(['m1'])
    const syn = searchCorpus('syn ack', corpus)
    expect(syn).toMatchObject([{ kind: 'card', id: 'c2', title: 'TCP bắt tay mấy bước?' }])
    expect(syn[0]?.excerpt).toContain('SYN-ACK')
  })

  it('thẻ khớp mặt trước được xếp như khớp tiêu đề', () => {
    const hits = searchCorpus('trang thai lien ket', corpus)
    expect(hits[0]).toMatchObject({ kind: 'card', id: 'c1' })
  })

  it('khớp thẻ tag của ghi chú; bỏ môn đã lưu trữ', () => {
    expect(ids(searchCorpus('osi', corpus))).toEqual(expect.arrayContaining(['n2', 'n3']))
    expect(ids(searchCorpus('dinh tuyen', corpus))).not.toContain('s2')
    expect(searchCorpus('mmt', corpus)).toMatchObject([{ kind: 'subject', id: 's1' }])
  })

  it('query ngắn hơn 2 ký tự -> rỗng; giới hạn số kết quả', () => {
    expect(searchCorpus('d', corpus)).toEqual([])
    expect(searchCorpus('dinh tuyen', corpus, 1)).toHaveLength(1)
  })

  it('cardTitle gộp khoảng trắng và cắt câu quá dài', () => {
    expect(cardTitle('  Mặt\n  trước ')).toBe('Mặt trước')
    expect(cardTitle('x'.repeat(300))).toHaveLength(160)
  })
})

describe('toSearchHits — hàng RPC search_workspace -> SearchHit', () => {
  const row = (entity_type: string, excerpt: string | null = null) => ({
    entity_type, entity_id: `${entity_type}-1`, title: 'Định tuyến OSPF', subject_id: null, excerpt, rank_score: 0.8,
  })

  it('đổi tên trường, cắt gọn đoạn trích quanh chỗ khớp', () => {
    const long = `${'a '.repeat(80)}OSPF dùng định tuyến trạng thái liên kết${' b'.repeat(80)}`
    const [hit] = toSearchHits([row('note', long)], 'dinh tuyen')
    expect(hit).toMatchObject({ kind: 'note', id: 'note-1', subjectId: null, score: 0.8 })
    expect(hit?.excerpt).toContain('định tuyến')
    expect(hit!.excerpt!.length).toBeLessThan(long.length)
  })

  it('bỏ qua loại lạ (server mới hơn client), dữ liệu sai hình dạng thì ném lỗi Zod', () => {
    expect(toSearchHits([row('resource'), row('mistake')], 'x').map((h) => h.kind)).toEqual(['mistake'])
    expect(() => toSearchHits([{ entity_type: 'note' }], 'x')).toThrow()
  })
})

describe('createOfflineSearch', () => {
  const localHit: SearchHit = { kind: 'note', id: 'local', title: 'L', subjectId: null, excerpt: null, score: 1 }
  const local = { query: () => Promise.resolve([localHit]) }

  it('mất mạng / 5xx / chưa có RPC (404) -> tìm trên bản đệm cục bộ', async () => {
    for (const err of [new TypeError('Failed to fetch'), new RemoteError('down', 503, ''), new RemoteError('missing', 404, 'PGRST202')]) {
      const search = createOfflineSearch({ query: () => Promise.reject(err) }, local)
      await expect(search.query('osp')).resolves.toEqual([localHit])
    }
  })

  it('lỗi khác (vd: 403 bị chặn quyền) vẫn báo lên', async () => {
    const search = createOfflineSearch({ query: () => Promise.reject(new RemoteError('denied', 403, '42501')) }, local)
    await expect(search.query('osp')).rejects.toThrow('denied')
  })
})
