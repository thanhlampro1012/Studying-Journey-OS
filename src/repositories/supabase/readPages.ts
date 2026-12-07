import { z } from 'zod'
import { unwrap } from './unwrap'

type PageResult = Parameters<typeof unwrap<unknown>>[0] & { count: number | null }
type CountOption = { count?: 'exact' }

// Lấy tổng số dòng cùng trang đầu. Tránh thêm một request rỗng và vẫn hỗ trợ project có giới hạn dưới 500 dòng.
export async function readPages<T>(
  schema: z.ZodType<T>,
  read: (from: number, to: number, options: CountOption) => PromiseLike<PageResult>,
  limit = Infinity,
): Promise<T[]> {
  const rows: T[] = []
  let total = limit
  while (rows.length < total) {
    const size = Math.min(500, total - rows.length)
    const page = await read(rows.length, rows.length + size - 1, rows.length ? {} : { count: 'exact' })
    const batch = z.array(schema).parse(unwrap(page))
    if (page.count !== null) total = Math.min(total, page.count)
    rows.push(...batch)
    if (batch.length === 0) break
  }
  return rows
}
