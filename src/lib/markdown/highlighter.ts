/**
 * Tô màu code bằng shiki — nạp LƯỜI (dynamic import) và chỉ các ngôn ngữ sinh viên CNTT hay dùng.
 * - Engine JavaScript thay vì WASM Oniguruma: không tải file .wasm ~600KB.
 * - Import từng ngôn ngữ thay vì bundle đầy đủ: tránh hơn 200 chunk ngôn ngữ lọt vào precache PWA.
 * Chỉ người mở trang có code block mới phải tải shiki.
 */
import type { HighlighterCore } from 'shiki/core'

const LANG_ALIASES: Record<string, string> = {
  'c++': 'cpp', cc: 'cpp', h: 'c', hpp: 'cpp',
  py: 'python', python3: 'python',
  js: 'javascript', jsx: 'javascript',
  ts: 'typescript', tsx: 'typescript',
  sh: 'bash', shell: 'bash', zsh: 'bash',
  md: 'markdown', postgres: 'sql', postgresql: 'sql',
}

export const SUPPORTED_LANGS = ['c', 'cpp', 'python', 'java', 'javascript', 'typescript', 'sql', 'bash', 'json', 'markdown'] as const
export type SupportedLang = (typeof SUPPORTED_LANGS)[number]
/** Hai theme: shiki sinh biến --shiki-light / --shiki-dark, CSS chọn theo class .dark (xem index.css). */
export const CODE_THEMES = { light: 'github-light', dark: 'github-dark-dimmed' } as const

type LangInput = Parameters<HighlighterCore['loadLanguage']>[0]

const LANG_LOADERS: Record<SupportedLang, LangInput> = {
  c: () => import('shiki/dist/langs/c.mjs'),
  cpp: () => import('shiki/dist/langs/cpp.mjs'),
  python: () => import('shiki/dist/langs/python.mjs'),
  java: () => import('shiki/dist/langs/java.mjs'),
  javascript: () => import('shiki/dist/langs/javascript.mjs'),
  typescript: () => import('shiki/dist/langs/typescript.mjs'),
  sql: () => import('shiki/dist/langs/sql.mjs'),
  bash: () => import('shiki/dist/langs/bash.mjs'),
  json: () => import('shiki/dist/langs/json.mjs'),
  markdown: () => import('shiki/dist/langs/markdown.mjs'),
}

let highlighterPromise: Promise<HighlighterCore> | null = null
const langPromises = new Map<SupportedLang, Promise<void>>()

function loadHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
    ])
    return createHighlighterCore({
      engine: createJavaScriptRegexEngine(),
      themes: [import('shiki/dist/themes/github-light.mjs'), import('shiki/dist/themes/github-dark-dimmed.mjs')],
      // Tải lười từng ngôn ngữ khi gặp code block tương ứng (ví dụ cpp ~797 kB chỉ tải khi mở code C++).
      langs: [],
    })
  })().catch((error: unknown) => {
    highlighterPromise = null // lỗi mạng khi tải chunk -> cho thử lại lần sau
    throw error
  })
  return highlighterPromise
}

async function ensureLanguage(highlighter: HighlighterCore, lang: SupportedLang): Promise<void> {
  if (highlighter.getLoadedLanguages().includes(lang)) return
  let pending = langPromises.get(lang)
  if (!pending) {
    pending = highlighter.loadLanguage(LANG_LOADERS[lang]).catch((error: unknown) => {
      langPromises.delete(lang)
      throw error
    })
    langPromises.set(lang, pending)
  }
  await pending
}

/** Chuẩn hóa tên ngôn ngữ từ ```lang; trả null nếu không hỗ trợ (hiển thị dạng thường). */
export function normalizeLang(lang: string | undefined): SupportedLang | null {
  if (!lang) return null
  const key = lang.trim().toLowerCase()
  const resolved = LANG_ALIASES[key] ?? key
  return (SUPPORTED_LANGS as readonly string[]).includes(resolved) ? (resolved as SupportedLang) : null
}

/** Trả HTML đã tô màu. shiki tự escape mã nguồn nên an toàn khi gắn vào DOM. */
export async function highlightCode(code: string, lang: string): Promise<string> {
  const resolved = normalizeLang(lang)
  if (!resolved) throw new Error(`Ngôn ngữ không hỗ trợ: ${lang}`)
  const highlighter = await loadHighlighter()
  await ensureLanguage(highlighter, resolved)
  // defaultColor: false -> không có màu mặc định nào thắng; màu do biến CSS quyết định theo giao diện
  return highlighter.codeToHtml(code, { lang: resolved, themes: CODE_THEMES, defaultColor: false })
}
