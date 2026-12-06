import { describe, expect, it } from 'vitest'
import { driveProblemId, planDriveImport, problemTitle, toTag, type DriveFolderNode } from '@/features/algo/lib/driveImport'
import { NewAlgoProblemSchema } from '@/types/domain'

const ROOT = { id: 'cp14', name: 'Competitive Programming' }
// Giống Drive thật: CP14/Thang11/Buoi6/... và CP14/Thang12/Buoi1/...
const folders: DriveFolderNode[] = [
  { id: 't12', name: 'Thang12', parents: ['cp14'] },
  { id: 't11', name: 'Thang11', parents: ['cp14'] },
  { id: 'b1', name: 'Buoi1', parents: ['t12'] },
  { id: 'b6', name: 'Buoi6', parents: ['t11'] },
  { id: 'p10', name: '10. Ballgame', parents: ['b1'] },
  { id: 'p2', name: '2. LargestAllowedArea', parents: ['b1'] },
  { id: 'tests', name: 'tests', parents: ['p2'] }, // folder con trong một bài: không được thành bài riêng
  { id: 'p1', name: '1. Bus-stop', parents: ['b1'] },
  { id: 'q1', name: '1. NumberofSubsetXOR', parents: ['b6'] },
  { id: 'free', name: 'Ghi chu tu hoc', parents: ['t12'] }, // folder lá không đánh số
  { id: 'other', name: 'Mạng máy tính', parents: ['root'] }, // ngoài cây CP
]

describe('planDriveImport — cây folder CP -> bài trong Algo Tracker', () => {
  it('mỗi folder bài thành một bài, đúng thứ tự Drive, tag theo tháng/buổi', () => {
    const plan = planDriveImport(ROOT, folders, new Set())
    expect(plan.map((p) => p.title)).toEqual(['NumberofSubsetXOR', 'Bus-stop', 'LargestAllowedArea', 'Ballgame', 'Ghi chu tu hoc'])
    expect(plan[1]).toMatchObject({
      platform: 'custom',
      externalId: 'gd-p1',
      status: 'todo',
      url: 'https://drive.google.com/drive/folders/p1',
      tags: ['competitive-programming', 'thang12', 'buoi1'],
    })
    // Hợp lệ với schema domain (giới hạn độ dài tag, externalId, url)
    for (const p of plan) expect(NewAlgoProblemSchema.safeParse(p).success).toBe(true)
  })

  it('bài đã có (cùng externalId) bị bỏ qua -> nhập lại không trùng, không ghi đè trạng thái', () => {
    const plan = planDriveImport(ROOT, folders, new Set([driveProblemId('p1'), driveProblemId('q1')]))
    expect(plan.map((p) => p.externalId)).toEqual(['gd-p2', 'gd-p10', 'gd-free'])
  })

  it('folder gốc rỗng / cây có vòng lặp -> không treo, không có bài', () => {
    expect(planDriveImport(ROOT, [], new Set())).toEqual([])
    const loop: DriveFolderNode[] = [
      { id: 'a', name: 'A', parents: ['cp14', 'b'] },
      { id: 'b', name: 'B', parents: ['a'] },
    ]
    expect(() => planDriveImport(ROOT, loop, new Set())).not.toThrow()
  })

  it('tên bài và tag', () => {
    expect(problemTitle('4) Fruit')).toBe('Fruit')
    expect(problemTitle('5. YnlilSubarray (Extreme)')).toBe('YnlilSubarray (Extreme)')
    expect(problemTitle('2026')).toBe('2026')
    expect(toTag('  Thang 12 ')).toBe('thang-12')
    expect(driveProblemId('x'.repeat(50))).toHaveLength(40)
  })
})
