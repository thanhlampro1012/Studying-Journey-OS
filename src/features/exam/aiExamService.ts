/**
 * Gọi Edge Function `exam-generator` (chỉ Cloud Mode). Lỗi nào server đánh dấu `fallback` (chưa có key, hết lượt)
 * thì UI chuyển sang cách chép–dán claude.ai thay vì bế tắc.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { AiDocument } from './lib/aiExamDocs'

const FUNCTION = 'exam-generator'

export class AiExamError extends Error {
  constructor(message: string, readonly fallback: boolean) {
    super(message)
    this.name = 'AiExamError'
  }
}

const ErrorBodySchema = z.object({ error: z.string(), fallback: z.boolean().optional() })
export const AiStatusSchema = z.object({ enabled: z.boolean(), remaining: z.number().int(), limit: z.number().int(), reason: z.string().optional() })
export type AiStatus = z.infer<typeof AiStatusSchema>
const GenerateSchema = z.object({ result: z.unknown(), remaining: z.number().int() })

type Body = { action: 'status' } | { action: 'generate'; instructions: string; documents: AiDocument[] }

async function call<T>(client: SupabaseClient, body: Body, schema: z.ZodType<T>, timeout: number): Promise<T> {
  const { data, error } = await client.functions.invoke(FUNCTION, { body, timeout })
  if (error) {
    const context: unknown = (error as { context?: unknown }).context
    if (context instanceof Response) {
      const parsed = ErrorBodySchema.safeParse(await context.json().catch(() => null))
      if (parsed.success) throw new AiExamError(parsed.data.error, parsed.data.fallback ?? false)
      // 404 = function chưa deploy
      if (context.status === 404) throw new AiExamError('Server chưa có chức năng tạo đề. Dùng cách chép–dán claude.ai.', true)
    }
    throw new AiExamError('Không kết nối được máy chủ tạo đề. Kiểm tra mạng hoặc dùng cách chép–dán claude.ai.', true)
  }
  return schema.parse(data)
}

export const aiExamApi = {
  status: (client: SupabaseClient) => call(client, { action: 'status' }, AiStatusSchema, 15_000),
  /** Claude cần 1–2 phút cho đề vài chục câu -> chờ tối đa 160 giây (giới hạn của Edge Function là 150 giây). */
  generate: (client: SupabaseClient, instructions: string, documents: AiDocument[]) =>
    call(client, { action: 'generate', instructions, documents }, GenerateSchema, 160_000),
}
