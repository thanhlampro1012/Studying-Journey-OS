/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_APP_ENV?: string
  /** Tùy chọn: bật theo dõi lỗi Sentry. Để trống = tắt hoàn toàn. */
  readonly VITE_SENTRY_DSN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Phiên bản trong package.json, Vite thay vào lúc build. */
declare const __APP_VERSION__: string
