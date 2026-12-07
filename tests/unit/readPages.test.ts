import { expect, it } from 'vitest'
import { z } from 'zod'
import { readPages } from '@/repositories/supabase/readPages'

it('đọc qua giới hạn mỗi request của server, giữ đủ lịch sử và giới hạn do trang yêu cầu', async () => {
  const history = Array.from({ length: 120 }, (_, i) => i)
  const read = async (from: number, to: number) => ({
    data: history.slice(from, Math.min(from + 40, to + 1)), error: null, count: from === 0 ? history.length : null,
  })
  expect(await readPages(z.number(), read)).toEqual(history)
  expect(await readPages(z.number(), read, 52)).toEqual(history.slice(0, 52))
})
