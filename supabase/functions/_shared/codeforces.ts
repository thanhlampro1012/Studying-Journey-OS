/** Hợp đồng user.status dùng chung cho trình duyệt và Edge Function. */
import { z } from 'zod'

export const CODEFORCES_CACHE_TTL_SECONDS = 1800
export const CODEFORCES_SUBMISSION_LIMIT = 2000
export const CODEFORCES_HANDLE_REGEX = /^[A-Za-z0-9_.-]{3,24}$/

export const CodeforcesHandleSchema = z.string().trim()
  .regex(CODEFORCES_HANDLE_REGEX, 'Handle Codeforces gồm 3–24 ký tự: chữ, số, _ . -')

export const CfSubmissionSchema = z.object({
  id: z.number().int(),
  creationTimeSeconds: z.number().int().nonnegative(),
  problem: z.object({
    contestId: z.number().int().optional(),
    problemsetName: z.string().optional(),
    index: z.string().min(1),
    name: z.string().min(1),
    rating: z.number().int().optional(),
    tags: z.array(z.string()).default([]),
  }),
  // Bài đang chấm có thể chưa có verdict.
  verdict: z.string().optional(),
})
export type CfSubmission = z.infer<typeof CfSubmissionSchema>

export const CfStatusResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('OK'), result: z.array(CfSubmissionSchema) }),
  z.object({ status: z.literal('FAILED'), comment: z.string().default('Codeforces từ chối yêu cầu') }),
])
