/**
 * Edge Function `exam-generator` (Deno) — tạo đề thi bằng Claude từ form đề + tài liệu của người dùng.
 *
 * Hai hành động (body JSON), đều cần JWT Supabase của người dùng:
 *  - `status`: server đã có ANTHROPIC_API_KEY chưa + còn bao nhiêu lượt hôm nay -> app chọn đường API hay chép–dán.
 *  - `generate` { instructions, documents }: lấy 1 lượt (bảng ai_usage, database/008), gửi tài liệu + yêu cầu cho Claude,
 *     trả JSON đề (structured outputs). App validate lại bằng Zod trước khi lưu — không tin đầu ra AI.
 *
 * Bảo mật:
 *  - API key chỉ nằm trong secret của function, không bao giờ tới trình duyệt.
 *  - System prompt + JSON schema cố định ở server (schema.ts): client chỉ gửi mô tả yêu cầu và tài liệu.
 *  - Giới hạn lượt/ngày ghi bằng service role vào bảng client chỉ đọc được -> không tự đặt lại bộ đếm.
 *
 * Secret: ANTHROPIC_API_KEY (bắt buộc), AI_EXAM_DAILY_LIMIT (mặc định 10), AI_EXAM_MODEL (mặc định claude-sonnet-4-5),
 *         ALLOWED_ORIGINS (tùy chọn, danh sách origin ngăn cách dấu phẩy).
 * Deploy: supabase functions deploy exam-generator
 */
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'zod'
import { createCorsContext } from '../_shared/cors.ts'
import { resolveExamModel, shouldRefundQuota, vietnamDayKey } from '../_shared/examQuota.ts'
import { OUTPUT_SCHEMA, SYSTEM_PROMPT } from './schema.ts'

const FEATURE = 'exam'
const MAX_BASE64_CHARS = 28 * 1024 * 1024 // ~20 MB file gốc

const DocumentSchema = z.discriminatedUnion('kind', [
  z.object({ name: z.string().min(1).max(200), kind: z.literal('pdf'), mediaType: z.literal('application/pdf'), data: z.string().min(1) }),
  z.object({ name: z.string().min(1).max(200), kind: z.literal('image'), mediaType: z.enum(['image/png', 'image/jpeg', 'image/gif', 'image/webp']), data: z.string().min(1) }),
  z.object({ name: z.string().min(1).max(200), kind: z.literal('text'), mediaType: z.literal('text/plain'), data: z.string().min(1).max(400_000) }),
])
const BodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status') }),
  z.object({ action: z.literal('generate'), instructions: z.string().min(1).max(20_000), documents: z.array(DocumentSchema).max(20) }),
])
type Doc = z.infer<typeof DocumentSchema>

const dailyLimit = () => Math.max(1, Number(Deno.env.get('AI_EXAM_DAILY_LIMIT') ?? 10) || 10)

/** Tài liệu -> content block: PDF/văn bản là `document` (có tiêu đề = tên file), ảnh kèm dòng chú thích tên. */
function toBlocks(docs: Doc[]): Anthropic.Messages.ContentBlockParam[] {
  return docs.flatMap((d): Anthropic.Messages.ContentBlockParam[] => {
    if (d.kind === 'pdf') return [{ type: 'document', title: d.name, source: { type: 'base64', media_type: 'application/pdf', data: d.data } }]
    if (d.kind === 'text') return [{ type: 'document', title: d.name, source: { type: 'text', media_type: 'text/plain', data: d.data } }]
    return [{ type: 'text', text: `Ảnh: ${d.name}` }, { type: 'image', source: { type: 'base64', media_type: d.mediaType, data: d.data } }]
  })
}

Deno.serve(async (req) => {
  const { json, preflight, allowedRequest } = createCorsContext(req, Deno.env.get('ALLOWED_ORIGINS'))
  if (req.method === 'OPTIONS') return preflight()
  if (!allowedRequest) return json({ error: 'Origin không được phép' }, 403)
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authorization = req.headers.get('Authorization')
  if (!authorization) return json({ error: 'Thiếu thông tin đăng nhập' }, 401)
  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const userDb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userError } = await userDb.auth.getUser()
  if (userError || !userData.user) return json({ error: 'Phiên đăng nhập không hợp lệ' }, 401)
  const userId = userData.user.id

  const parsed = BodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Yêu cầu không hợp lệ' }, 400)
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  const limit = dailyLimit()

  if (parsed.data.action === 'status') {
    // Đọc bằng JWT người dùng (policy chỉ-đọc). Chưa chạy 008 -> coi như chưa bật.
    const today = vietnamDayKey()
    const { data, error } = await userDb.from('ai_usage').select('count').eq('day', today).eq('feature', FEATURE).maybeSingle()
    if (error) return json({ enabled: false, remaining: 0, limit, reason: 'Chưa chạy database/008_ai_usage.sql' })
    return json({ enabled: Boolean(apiKey), remaining: Math.max(0, limit - Number(data?.count ?? 0)), limit })
  }

  if (!apiKey) return json({ error: 'Server chưa có ANTHROPIC_API_KEY. Hãy dùng cách chép–dán claude.ai.', fallback: true }, 503)
  const { instructions, documents } = parsed.data
  if (documents.reduce((n, d) => n + d.data.length, 0) > MAX_BASE64_CHARS) return json({ error: 'Tài liệu quá lớn (tối đa ~20 MB mỗi lần).' }, 413)

  // Lấy 1 lượt TRƯỚC khi gọi Claude; hoàn lại qua `ai_usage_refund` nếu phía Claude lỗi (401/502/503/504/exception).
  const adminDb = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } })
  const { data: used, error: usageError } = await adminDb.rpc('ai_usage_take', { p_user: userId, p_feature: FEATURE, p_limit: limit })
  if (usageError) return json({ error: 'Chưa chạy database/008_ai_usage.sql trên Supabase.' }, 503)
  if (used === null) return json({ error: `Bạn đã dùng hết ${limit} lượt tạo đề hôm nay. Mai thử lại, hoặc dùng cách chép–dán claude.ai.`, fallback: true }, 429)
  const usageDay = vietnamDayKey()

  const refundQuota = async () => {
    try {
      await adminDb.rpc('ai_usage_refund', { p_day: usageDay, p_user: userId, p_feature: FEATURE })
    } catch (refundErr) {
      console.error('exam-generator refund failed', refundErr instanceof Error ? refundErr.message : refundErr)
    }
  }

  const client = new Anthropic({ apiKey, timeout: 140_000, maxRetries: 1 })
  const model = resolveExamModel(Deno.env.get('AI_EXAM_MODEL'))
  try {
    const stream = client.messages.stream({
      model,
      max_tokens: 16_384,
      system: `${SYSTEM_PROMPT}\nTrả về DUY NHẤT một đối tượng JSON hợp lệ khớp đúng schema sau (không bọc markdown fence):\n${JSON.stringify(OUTPUT_SCHEMA)}`,
      messages: [{ role: 'user', content: [...toBlocks(documents), { type: 'text', text: instructions }] }],
    })
    const message = await stream.finalMessage()
    if (message.stop_reason === 'refusal') {
      await refundQuota()
      return json({ error: 'Claude từ chối tạo đề từ nội dung này.' }, 422)
    }
    if (message.stop_reason === 'max_tokens') {
      await refundQuota()
      return json({ error: 'Đề quá dài so với giới hạn. Lượt tạo đề đã được hoàn lại, hãy giảm số câu rồi thử lại.' }, 422)
    }
    const rawText = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim()
    const cleanText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    let result: unknown
    try {
      result = JSON.parse(cleanText)
    } catch {
      const start = cleanText.indexOf('{')
      const end = cleanText.lastIndexOf('}')
      if (start >= 0 && end > start) {
        try {
          result = JSON.parse(cleanText.slice(start, end + 1))
        } catch {
          await refundQuota()
          return json({ error: 'Claude trả kết quả không đọc được. Lượt tạo đề đã được hoàn lại, hãy thử lại.' }, 502)
        }
      } else {
        await refundQuota()
        return json({ error: 'Claude trả kết quả không đọc được. Lượt tạo đề đã được hoàn lại, hãy thử lại.' }, 502)
      }
    }
    return json({ result, remaining: Math.max(0, limit - Number(used)) })
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      await refundQuota()
      return json({ error: 'ANTHROPIC_API_KEY trên server không hợp lệ.', fallback: true }, 503)
    }
    if (error instanceof Anthropic.RateLimitError) {
      await refundQuota()
      return json({ error: 'Claude đang quá tải, thử lại sau ít phút.' }, 429)
    }
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      await refundQuota()
      return json({ error: 'Tạo đề quá lâu. Hãy giảm số câu hoặc bớt tài liệu.' }, 504)
    }
    if (error instanceof Anthropic.APIError) {
      const status = error.status ?? 502
      if (shouldRefundQuota(status)) await refundQuota()
      return json({ error: `Claude API lỗi (mã ${error.status ?? '?'}). Thử lại sau.` }, status === 401 ? 503 : 502)
    }
    if (shouldRefundQuota(error)) await refundQuota()
    return json({ error: 'Không tạo được đề. Thử lại sau.' }, 500)
  }
})
