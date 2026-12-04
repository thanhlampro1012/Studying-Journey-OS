/**
 * Mã ngẫu nhiên cho TRÌNH DUYỆT/THIẾT BỊ này (không phải người dùng): Realtime Pomodoro dùng nó để
 * bỏ qua tin nhắn của chính mình và biết máy nào "sở hữu" phiên đang chạy.
 * Không chứa thông tin cá nhân; xóa dữ liệu trang web thì được mã mới.
 */
import { z } from 'zod'

const KEY = 'studyos.deviceId'
const DeviceIdSchema = z.string().regex(/^[\w-]{8,64}$/)

let cached: string | null = null

export function getDeviceId(): string {
  if (cached) return cached
  let id: string | null = null
  try {
    const parsed = DeviceIdSchema.safeParse(localStorage.getItem(KEY))
    id = parsed.success ? parsed.data : null
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(KEY, id)
    }
  } catch {
    // localStorage bị chặn (chế độ riêng tư nghiêm ngặt): dùng mã tạm cho phiên này
    id ??= crypto.randomUUID()
  }
  cached = id
  return id
}
