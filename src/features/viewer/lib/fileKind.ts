/**
 * Nhận diện loại file để chọn trình xem — thuần, test được trong Node.
 * Ưu tiên NỘI DUNG (chữ ký byte đầu) rồi mới tới đuôi file / MIME, vì đuôi và MIME do người dùng
 * hoặc trình duyệt đặt, có thể sai.
 */
import { hasPdfSignature } from '@/features/reader/lib/pdfFile'

export type FileKind =
  | 'pdf'
  | 'image'
  | 'markdown'
  | 'code'
  | 'text'
  | 'csv'
  | 'json'
  | 'html'
  | 'audio'
  | 'video'
  | 'docx'
  | 'xlsx'
  | 'pptx'
  | 'archive'
  | 'opendocument'
  | 'epub'
  | 'notebook'
  | 'unknown'

/** Tên loại tệp hiện cho người dùng. */
export const KIND_LABEL: Record<FileKind, string> = {
  pdf: 'PDF', image: 'Ảnh', markdown: 'Markdown', code: 'Mã nguồn', text: 'Văn bản', csv: 'CSV', json: 'JSON', html: 'HTML',
  archive: 'Tệp nén', opendocument: 'OpenDocument', epub: 'EPUB', notebook: 'Jupyter',
  audio: 'Âm thanh', video: 'Video', docx: 'Word', xlsx: 'Excel', pptx: 'PowerPoint', unknown: 'Tệp khác',
}

export const MAX_FILE_BYTES = 150 * 1024 * 1024

const ext = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ''

const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico'])
const AUDIO_EXT = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'opus'])
const VIDEO_EXT = new Set(['mp4', 'webm', 'ogv', 'mov', 'm4v'])
const MARKDOWN_EXT = new Set(['md', 'markdown', 'mdx'])
const TEXT_EXT = new Set(['txt', 'log', 'ini', 'cfg', 'conf', 'env.example', 'gitignore', 'srt', 'vtt', 'tex', 'bib', 'rtf'])
/** Đuôi -> tên ngôn ngữ cho tô màu (khớp alias trong highlighter; không hỗ trợ thì hiện chữ thường). */
const CODE_LANG: Record<string, string> = {
  c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', py: 'python', java: 'java',
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
  sql: 'sql', sh: 'bash', bash: 'bash', zsh: 'bash', ps1: 'powershell', go: 'go', rs: 'rust', kt: 'kotlin',
  cs: 'csharp', php: 'php', rb: 'ruby', swift: 'swift', css: 'css', scss: 'scss', xml: 'xml', yml: 'yaml', yaml: 'yaml',
  toml: 'toml', dart: 'dart', lua: 'lua', r: 'r', m: 'matlab', asm: 'asm', s: 'asm', pas: 'pascal', vue: 'vue',
}

/** Google Docs/Sheets/Slides không tải được dạng gốc -> Drive API xuất ra PDF. */
export const GOOGLE_EXPORTS: Record<string, string> = {
  'application/vnd.google-apps.document': 'application/pdf',
  'application/vnd.google-apps.spreadsheet': 'application/pdf',
  'application/vnd.google-apps.presentation': 'application/pdf',
  'application/vnd.google-apps.drawing': 'application/pdf',
}

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  return sig.every((b, i) => bytes[offset + i] === b)
}

/** Chữ ký nhị phân phổ biến -> loại; null nếu không nhận ra. */
function sniff(head: Uint8Array): FileKind | null {
  if (hasPdfSignature(head)) return 'pdf'
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47])) return 'image' // PNG
  if (startsWith(head, [0xff, 0xd8, 0xff])) return 'image' // JPEG
  if (startsWith(head, [0x47, 0x49, 0x46, 0x38])) return 'image' // GIF
  if (startsWith(head, [0x52, 0x49, 0x46, 0x46]) && startsWith(head, [0x57, 0x45, 0x42, 0x50], 8)) return 'image' // WEBP
  if (startsWith(head, [0x49, 0x44, 0x33]) || startsWith(head, [0x66, 0x4c, 0x61, 0x43])) return 'audio' // MP3 (ID3), FLAC
  if (startsWith(head, [0x1a, 0x45, 0xdf, 0xa3])) return 'video' // WebM/Matroska
  return null
}

const isZip = (head: Uint8Array) => startsWith(head, [0x50, 0x4b, 0x03, 0x04])

export function codeLanguage(name: string): string | undefined {
  return CODE_LANG[ext(name)]
}

/**
 * `head` = vài KB đầu của file (không bắt buộc). Có head thì tin chữ ký trước;
 * ZIP chỉ là "vỏ" của Office -> phân loại tiếp theo đuôi.
 */
export function detectKind(name: string, mime = '', head?: Uint8Array): FileKind {
  const e = ext(name)
  const m = mime.toLowerCase()
  const sniffed = head ? sniff(head) : null
  if (sniffed) return sniffed
  if (e === 'pdf' || m === 'application/pdf') return head ? 'unknown' : 'pdf' // đuôi .pdf mà không có %PDF -> file hỏng/giả

  if (['odt', 'ods', 'odp', 'ott', 'ots', 'otp'].includes(e) || m.startsWith('application/vnd.oasis.opendocument.')) return 'opendocument'
  if (e === 'epub' || m === 'application/epub+zip') return 'epub'
  if (e === 'ipynb' || m === 'application/x-ipynb+json') return 'notebook'
  if (['docx', 'dotx', 'docm', 'dotm'].includes(e) || m.endsWith('wordprocessingml.document')) return head && !isZip(head) ? 'unknown' : 'docx'
  if (['xlsx', 'xltx', 'xlsm', 'xltm'].includes(e) || m.endsWith('spreadsheetml.sheet')) return head && !isZip(head) ? 'unknown' : 'xlsx'
  if (['pptx', 'ppsx', 'potx', 'pptm', 'ppsm', 'potm'].includes(e) || m.endsWith('presentationml.presentation')) return head && !isZip(head) ? 'unknown' : 'pptx'

  if (['zip', 'jar', 'cbz'].includes(e) || ['application/zip', 'application/x-zip-compressed'].includes(m) || (head && isZip(head))) return 'archive'
  if (IMAGE_EXT.has(e) || m.startsWith('image/')) return 'image'
  if (AUDIO_EXT.has(e) || m.startsWith('audio/')) return 'audio'
  if (VIDEO_EXT.has(e) || m.startsWith('video/')) return 'video'
  if (MARKDOWN_EXT.has(e) || m === 'text/markdown') return 'markdown'
  if (e === 'csv' || e === 'tsv' || m === 'text/csv' || m === 'text/tab-separated-values') return 'csv'
  if (e === 'json' || e === 'geojson' || m.endsWith('+json') || m === 'application/json') return 'json'
  if (e === 'html' || e === 'htm' || m === 'text/html') return 'html'
  if (CODE_LANG[e]) return 'code'
  if (TEXT_EXT.has(e) || m.startsWith('text/')) return 'text'
  // Không đuôi, không MIME nhưng nội dung toàn chữ (README, Makefile...) -> xem như văn bản
  if (head && looksLikeText(head)) return 'text'
  return 'unknown'
}

/** Loại của một tài liệu trong kho trên máy (chưa đọc nội dung — dùng cho icon, chọn trình xem ban đầu). */
export function kindOfDocument(doc: { fileName: string; mimeType?: string }): FileKind {
  // Bản ghi cũ (trước khi lưu MIME) đều là PDF đã qua kiểm tra chữ ký
  return detectKind(doc.fileName, doc.mimeType ?? (/\.pdf$/i.test(doc.fileName) ? 'application/pdf' : ''))
}

/** Không có byte 0 và ít ký tự điều khiển -> nhiều khả năng là văn bản. */
export function looksLikeText(head: Uint8Array): boolean {
  if (head.length === 0) return false
  let control = 0
  for (const b of head) {
    if (b === 0) return false
    if (b < 9 || (b > 13 && b < 32)) control++
  }
  return control / head.length < 0.02
}

/** Đuôi Office đời cũ (nhị phân) — không đọc được trên trình duyệt, gợi ý mở qua Google Drive. */
export function isLegacyOffice(name: string): boolean {
  return ['doc', 'xls', 'ppt'].includes(ext(name))
}

export type FileCheck = { ok: true } | { ok: false; reason: string }

export function checkFile(name: string, size: number): FileCheck {
  if (size === 0) return { ok: false, reason: `"${name}" là file rỗng` }
  if (size > MAX_FILE_BYTES) return { ok: false, reason: `"${name}" lớn hơn 150 MB` }
  return { ok: true }
}

/** MIME để tạo Blob khi hiển thị (ảnh/âm thanh/video cần đúng type). */
export function guessMime(name: string, mime = ''): string {
  if (mime && mime !== 'application/octet-stream') return mime
  const e = ext(name)
  const table: Record<string, string> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
    svg: 'image/svg+xml', avif: 'image/avif', ico: 'image/x-icon', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
    oga: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/opus', mp4: 'video/mp4',
    webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime', m4v: 'video/mp4', pdf: 'application/pdf',
  }
  return table[e] ?? 'application/octet-stream'
}
