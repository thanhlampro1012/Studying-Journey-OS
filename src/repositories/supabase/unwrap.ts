/**
 * Lỗi từ PostgREST/Supabase, giữ lại `status` để Sync Engine (Chặng 4) phân biệt:
 * - thử lại được: mất mạng (status 0), timeout 408, quá tải 429, lỗi server 5xx;
 * - KHÔNG thử lại: 4xx còn lại (dữ liệu sai, RLS chặn...) -> gửi lại bao nhiêu lần cũng vậy.
 */
export class RemoteError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message)
    this.name = 'RemoteError'
  }

  get retryable(): boolean {
    return isRetryableStatus(this.status)
  }
}

/** Chờ đúng tài khoản đăng nhập lại, giữ nguyên hàng đợi và số lần thử. */
export class SessionChangedError extends Error {
  constructor() {
    super('Phiên đăng nhập đã thay đổi. Hãy đăng nhập lại bằng tài khoản ban đầu.')
  }
}

export const isRetryableStatus = (status: number) => status === 0 || status === 408 || status === 429 || status >= 500

/** Lỗi có nên thử lại không (cả lỗi mạng ném thẳng từ fetch, không qua PostgREST). */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof RemoteError) return error.retryable
  return error instanceof TypeError // fetch thất bại (mất mạng, DNS...) ném TypeError
}

/** Kết quả PostgREST: lỗi -> ném RemoteError để TanStack Query / Sync Engine xử lý. */
export function unwrap<T>(result: { data: T; error: { message: string; code?: string } | null; status?: number }): T {
  if (result.error) throw new RemoteError(result.error.message, result.status ?? 0, result.error.code ?? '')
  return result.data
}
