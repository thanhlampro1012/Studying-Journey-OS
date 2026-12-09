import { describe, expect, test } from 'vitest'
import { isMissingFunction } from '@/features/analytics/remoteDailyMinutes'

describe('isMissingFunction', () => {
  test('PGRST202 = server chưa chạy SQL 006 -> nhớ cả phiên', () => {
    expect(isMissingFunction({ code: 'PGRST202' })).toBe(true)
  })

  test('lỗi khác (mạng, 5xx, quyền) -> lần sau vẫn thử lại', () => {
    expect(isMissingFunction(null)).toBe(false)
    expect(isMissingFunction({ code: '42501' })).toBe(false)
    expect(isMissingFunction({})).toBe(false)
  })
})
