import { describe, expect, it } from 'vitest'
import {
  AlgoProblemRowSchema,
  SubjectRowSchema,
  newSubjectToRow,
  subjectPatchToRow,
} from '@/repositories/supabase/mappers'

const row = {
  id: '9b1c6a2e-0000-4000-8000-000000000001',
  code: 'CS204',
  name: 'Mạng máy tính',
  color_hex: '#0EA5E9',
  exam_date: '2027-01-08',
  target_chapters: 8,
  completed_chapters: 5,
  xp: 1340,
  is_archived: false,
  drive_folder_id: '18OfRyCX0hmV3njg42MFKk9JX2hzH1RuB',
}

describe('Supabase mappers', () => {
  it('chuyển dòng snake_case của PostgreSQL thành domain camelCase', () => {
    expect(SubjectRowSchema.parse(row)).toEqual({
      id: row.id,
      code: 'CS204',
      name: 'Mạng máy tính',
      colorHex: '#0EA5E9',
      examDate: '2027-01-08',
      targetChapters: 8,
      completedChapters: 5,
      xp: 1340,
      isArchived: false,
      driveFolderId: '18OfRyCX0hmV3njg42MFKk9JX2hzH1RuB',
    })
    // Chuỗi rỗng trong DB coi như chưa gắn folder
    expect(SubjectRowSchema.parse({ ...row, drive_folder_id: '' }).driveFolderId).toBeNull()
  })

  it('ném lỗi khi DB trả về dữ liệu lệch hợp đồng', () => {
    expect(() => SubjectRowSchema.parse({ ...row, color_hex: 'xanh' })).toThrow()
    expect(() => SubjectRowSchema.parse({ ...row, xp: '1340' })).toThrow()
  })

  it('INSERT luôn kèm user_id để thỏa policy RLS WITH CHECK', () => {
    const insert = newSubjectToRow(
      { code: null, name: 'OS', colorHex: '#000000', examDate: null, targetChapters: 5 },
      'user-123',
    )
    expect(insert).toMatchObject({ user_id: 'user-123', color_hex: '#000000', completed_chapters: 0 })
  })

  it('PATCH chỉ gửi cột thay đổi', () => {
    expect(subjectPatchToRow({ completedChapters: 6, isArchived: true })).toEqual({
      completed_chapters: 6,
      is_archived: true,
    })
    expect(subjectPatchToRow({})).toEqual({})
  })

  it('folder Drive: gửi null để gỡ, vắng mặt thì không đụng tới', () => {
    expect(subjectPatchToRow({ driveFolderId: null })).toEqual({ drive_folder_id: null })
    expect(subjectPatchToRow({ name: 'OS' })).toEqual({ name: 'OS' })
  })
})

describe('AlgoProblemRowSchema', () => {
  const algoRow = {
    id: '9b1c6a2e-0000-4000-8000-000000000002',
    platform: 'codeforces',
    external_id: 'CF-20C',
    title: 'Dijkstra?',
    rating: 1900,
    status: 'solved',
    tags: ['graphs'],
    time_complexity: 'O(E log V)',
    space_complexity: null,
    url: 'https://codeforces.com/contest/20/problem/C',
    snippet_code: 'pq.push({0, 1});',
    notes_md: null,
    solved_at: '2027-01-02T10:00:00.123456+00:00',
    created_at: '2027-01-01T08:00:00+00:00',
    wrong_attempts: 2,
  }

  it('map cột snake_case (timestamptz của PostgREST) sang domain', () => {
    expect(AlgoProblemRowSchema.parse(algoRow)).toMatchObject({ externalId: 'CF-20C', snippetCode: 'pq.push({0, 1});', wrongAttempts: 2, solvedAt: algoRow.solved_at })
  })

  it('DB chưa chạy migration 003 (thiếu wrong_attempts) -> mặc định 0', () => {
    const { wrong_attempts: _omit, ...legacy } = algoRow
    expect(AlgoProblemRowSchema.parse(legacy).wrongAttempts).toBe(0)
  })
})
