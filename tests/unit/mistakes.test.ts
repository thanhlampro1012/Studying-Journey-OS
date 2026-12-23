import { afterEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import rawSeed from '@contracts/demo_seed_data.json'
import { filterMistakes, mistakeToCard, rootCauseLabel, summarizeMistakes } from '@/features/mistakes/lib/mistakes'
import { StudyOSGuestDb } from '@/lib/dexieDb'
import { EntityNotFoundError } from '@/repositories/IRepository'
import { LocalGuestRepository } from '@/repositories/LocalGuestRepository'
import { NewReviewCardSchema } from '@/types/cards'
import type { Mistake } from '@/types/domain'
import { parseDemoSeed } from '@/types/seed'

const m = (over: Partial<Mistake>): Mistake => ({
  id: 'm',
  subjectId: 'sub_net',
  sourceAttemptId: null,
  chapterTag: 'VLSM',
  title: 'Chia VLSM sai thứ tự',
  problemMd: 'Chồng lấn dải địa chỉ',
  wrongApproachMd: null,
  correctSolutionMd: 'Sắp xếp giảm dần',
  rootCause: 'concept_gap',
  mastered: false,
  createdAt: '2027-01-01T00:00:00.000Z',
  ...over,
})

describe('summarizeMistakes', () => {
  it('chỉ đếm nguyên nhân của lỗi chưa khắc phục, tìm nguyên nhân phổ biến nhất', () => {
    const s = summarizeMistakes([
      m({ id: '1', rootCause: 'misread' }),
      m({ id: '2', rootCause: 'edge_case' }),
      m({ id: '3', rootCause: 'edge_case' }),
      m({ id: '4', rootCause: 'misread', mastered: true }),
      m({ id: '5', rootCause: 'misread', mastered: true }),
    ])
    expect(s).toMatchObject({ open: 3, mastered: 2, topCause: 'edge_case' })
    expect(s.byCause.misread).toBe(1)
  })
  it('không còn lỗi -> topCause null', () => {
    expect(summarizeMistakes([m({ mastered: true })]).topCause).toBeNull()
    expect(summarizeMistakes([]).open).toBe(0)
  })
})

describe('filterMistakes', () => {
  const list = [
    m({ id: 'a', title: 'Dijkstra TLE', subjectId: 'sub_dsa', rootCause: 'complexity_tle' }),
    m({ id: 'b', title: 'Chia VLSM', subjectId: 'sub_net' }),
    m({ id: 'c', title: 'Đọc nhầm mask', subjectId: 'sub_net', rootCause: 'misread', mastered: true }),
  ]
  const base = { subjectId: null, cause: null, showMastered: false, query: '' }
  it('mặc định ẩn lỗi đã khắc phục', () => expect(filterMistakes(list, base).map((x) => x.id)).toEqual(['a', 'b']))
  it('lọc theo môn + nguyên nhân + hiện cả đã khắc phục', () => {
    expect(filterMistakes(list, { ...base, subjectId: 'sub_net', showMastered: true }).map((x) => x.id)).toEqual(['b', 'c'])
    expect(filterMistakes(list, { ...base, cause: 'complexity_tle' }).map((x) => x.id)).toEqual(['a'])
  })
  it('tìm không dấu', () => expect(filterMistakes(list, { ...base, query: 'dijkstra' }).map((x) => x.id)).toEqual(['a']))
})

describe('mistakeToCard', () => {
  it('tạo thẻ hợp lệ, có cảnh báo cách sai nếu có', () => {
    const card = mistakeToCard(m({ id: 'mis_9', wrongApproachMd: 'Chia theo thứ tự đề\nbài' }))
    expect(NewReviewCardSchema.parse(card)).toMatchObject({ sourceType: 'mistake', sourceRefId: 'mis_9', subjectId: 'sub_net' })
    expect(card.frontMd).toContain('**Chia VLSM sai thứ tự**')
    expect(card.backMd).toBe('Sắp xếp giảm dần\n\n> **Tránh:** Chia theo thứ tự đề\n> bài')
  })
  it('không có cách sai -> chỉ đáp án', () => expect(mistakeToCard(m({})).backMd).toBe('Sắp xếp giảm dần'))
  it('nhãn tiếng Việt', () => expect(rootCauseLabel('complexity_tle')).toBe('Chạy quá giờ'))
})

const dbs: Dexie[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

describe('Guest mistakes CRUD', () => {
  let n = 0
  function setup() {
    const db = new StudyOSGuestDb(`mistakes-test-${++n}`)
    dbs.push(db)
    let t = Date.UTC(2027, 0, 1, 8)
    let id = 0
    const repo = new LocalGuestRepository({
      db,
      loadSeed: async () => parseDemoSeed(rawSeed),
      generateId: () => `mis_new_${++id}`,
      now: () => new Date((t += 60_000)),
    })
    return repo
  }

  it('tạo: điền mặc định, ô cách làm sai trống -> null, lên đầu danh sách', async () => {
    const repo = setup()
    const created = await repo.mistakes.create({
      subjectId: 'sub_net',
      title: '  Quên trừ 2 địa chỉ  ',
      problemMd: 'Tính số host /27',
      wrongApproachMd: '   ',
      correctSolutionMd: '$2^5 - 2 = 30$',
    })
    expect(created).toMatchObject({ title: 'Quên trừ 2 địa chỉ', chapterTag: 'General', rootCause: 'concept_gap', wrongApproachMd: null, mastered: false, sourceAttemptId: null })
    expect((await repo.mistakes.list())[0]?.id).toBe('mis_new_1')
  })

  it('patch chỉ đánh dấu đã khắc phục, giữ nguyên nội dung', async () => {
    const repo = setup()
    const updated = await repo.mistakes.update('mis_02', { mastered: true })
    expect(updated).toMatchObject({ mastered: true, title: 'Chia VLSM không sắp xếp yêu cầu host giảm dần', rootCause: 'concept_gap' })
    expect(updated.wrongApproachMd).not.toBeNull()
  })

  it('validate + không tồn tại + xóa', async () => {
    const repo = setup()
    await expect(repo.mistakes.create({ subjectId: null, title: 'x', problemMd: '', correctSolutionMd: 'y' })).rejects.toThrow()
    await expect(repo.mistakes.update('khong-co', { mastered: true })).rejects.toBeInstanceOf(EntityNotFoundError)
    await repo.mistakes.remove('mis_01')
    expect((await repo.mistakes.list()).map((x) => x.id)).toEqual(['mis_02'])
  })
})
