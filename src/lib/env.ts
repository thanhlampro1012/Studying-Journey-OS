/**
 * Biến môi trường phía client — validate bằng Zod ngay khi khởi động.
 * Chỉ chứa khóa CÔNG KHAI (anon key được bảo vệ bởi RLS). Secret không bao giờ có tiền tố VITE_.
 * Thiếu cấu hình Supabase không làm sập app: Guest Mode vẫn chạy, Cloud Mode bị vô hiệu hóa.
 */
import { z } from 'zod'

const PLACEHOLDER = /your-project-id|your-supabase-anon-key/

const SupabaseEnvSchema = z.object({
  VITE_SUPABASE_URL: z.url().refine((v) => !PLACEHOLDER.test(v)),
  VITE_SUPABASE_ANON_KEY: z.string().min(20).refine((v) => !PLACEHOLDER.test(v)),
})

export interface SupabaseConfig {
  url: string
  anonKey: string
}

export function readSupabaseConfig(env: Record<string, unknown>): SupabaseConfig | null {
  const parsed = SupabaseEnvSchema.safeParse(env)
  if (!parsed.success) return null
  return { url: parsed.data.VITE_SUPABASE_URL, anonKey: parsed.data.VITE_SUPABASE_ANON_KEY }
}

export const supabaseConfig = readSupabaseConfig(import.meta.env)
export const isCloudConfigured = supabaseConfig !== null

/** OAuth Client ID của Google (công khai). Thiếu hoặc còn giá trị mẫu -> tính năng Google Drive tự ẩn. */
const GoogleClientIdSchema = z.string().regex(/^[\w-]+\.apps\.googleusercontent\.com$/).refine((v) => !v.startsWith('your-'))

export function readGoogleClientId(env: Record<string, unknown>): string | null {
  const parsed = GoogleClientIdSchema.safeParse(env.VITE_GOOGLE_CLIENT_ID)
  return parsed.success ? parsed.data : null
}

export const googleClientId = readGoogleClientId(import.meta.env)

/**
 * API key trình duyệt cho Google Picker (công khai như anon key, nhưng PHẢI giới hạn trên Google Cloud:
 * chỉ Picker API + chỉ tên miền của app). Thiếu -> nút "Chọn bằng Google Picker" tự ẩn.
 */
const GoogleApiKeySchema = z.string().regex(/^AIza[\w-]{35}$/)

export function readGoogleApiKey(env: Record<string, unknown>): string | null {
  const parsed = GoogleApiKeySchema.safeParse(env.VITE_GOOGLE_API_KEY)
  return parsed.success ? parsed.data : null
}

export const googleApiKey = readGoogleApiKey(import.meta.env)

/**
 * Địa chỉ 2 app tiếng Anh nhúng vào trang /english. Chỉ nhận https (hoặc http://localhost khi dev).
 * Từ vựng có mặc định = bản LinhLamEnglish trên GitHub Pages; Phòng luyện IELTS chưa có bản host thì null.
 */
export const DEFAULT_VOCAB_APP_URL = 'https://thanhlampro1012.github.io/LinhLamEnglish/'
const AppUrlSchema = z.url().refine((v) => v.startsWith('https://') || v.startsWith('http://localhost'))

export function readAppUrl(value: unknown, fallback: string | null): string | null {
  const parsed = AppUrlSchema.safeParse(value)
  return parsed.success ? parsed.data : fallback
}

export const vocabAppUrl = readAppUrl(import.meta.env.VITE_VOCAB_APP_URL, DEFAULT_VOCAB_APP_URL)
export const ieltsAppUrl = readAppUrl(import.meta.env.VITE_IELTS_APP_URL, null)
/** Bản gốc Phòng luyện IELTS trên claude.ai (cần đăng nhập đúng tài khoản sở hữu). */
export const IELTS_ARTIFACT_URL = 'https://claude.ai/artifact/DUiHMmzWyWzTXUHMPFKXUS'
