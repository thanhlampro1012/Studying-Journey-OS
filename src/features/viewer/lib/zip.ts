/**
 * Đọc file ZIP tối giản (docx/xlsx/pptx đều là ZIP chứa XML) — KHÔNG cần thư viện:
 * giải nén bằng `DecompressionStream('deflate-raw')` có sẵn trong trình duyệt (và Node 21+).
 *
 * Cấu trúc ZIP: cuối file có "End of Central Directory" -> trỏ tới danh mục trung tâm liệt kê mọi
 * entry (tên, kích thước, vị trí local header). Đọc danh mục rồi giải nén entry khi cần (lười).
 * Chống "zip bomb": giới hạn kích thước sau giải nén của từng entry.
 */

const EOCD = 0x06054b50
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50
export const MAX_ENTRY_BYTES = 64 * 1024 * 1024

export interface ZipEntry {
  name: string
  method: number
  compressedSize: number
  size: number
  localOffset: number
}

export class ZipError extends Error {}

export interface ZipArchive {
  entries: Map<string, ZipEntry>
  bytes(name: string): Promise<Uint8Array | null>
  text(name: string): Promise<string | null>
}

export function readZip(buffer: ArrayBuffer): ZipArchive {
  const view = new DataView(buffer)
  const u8 = new Uint8Array(buffer)
  // EOCD nằm trong 22 + 65535 byte cuối (có thể kèm comment)
  let eocd = -1
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 22 - 65535); i--) {
    if (view.getUint32(i, true) === EOCD) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new ZipError('Không phải file ZIP/Office hợp lệ')
  const count = view.getUint16(eocd + 10, true)
  let p = view.getUint32(eocd + 16, true)
  const decoder = new TextDecoder()
  const entries = new Map<string, ZipEntry>()
  for (let i = 0; i < count; i++) {
    if (p + 46 > buffer.byteLength || view.getUint32(p, true) !== CENTRAL) throw new ZipError('Danh mục ZIP bị hỏng')
    const nameLen = view.getUint16(p + 28, true)
    const extraLen = view.getUint16(p + 30, true)
    const commentLen = view.getUint16(p + 32, true)
    const name = decoder.decode(u8.subarray(p + 46, p + 46 + nameLen))
    entries.set(name, {
      name,
      method: view.getUint16(p + 10, true),
      compressedSize: view.getUint32(p + 20, true),
      size: view.getUint32(p + 24, true),
      localOffset: view.getUint32(p + 42, true),
    })
    p += 46 + nameLen + extraLen + commentLen
  }

  async function bytes(name: string): Promise<Uint8Array | null> {
    const e = entries.get(name)
    if (!e) return null
    if (e.size > MAX_ENTRY_BYTES) throw new ZipError(`Thành phần "${name}" quá lớn`)
    const lp = e.localOffset
    if (lp + 30 > buffer.byteLength || view.getUint32(lp, true) !== LOCAL) throw new ZipError('Dữ liệu ZIP bị hỏng')
    const start = lp + 30 + view.getUint16(lp + 26, true) + view.getUint16(lp + 28, true)
    if (start + e.compressedSize > buffer.byteLength || (e.method === 0 && e.size !== e.compressedSize)) {
      throw new ZipError('Kích thước mục ZIP không hợp lệ')
    }
    const raw = u8.subarray(start, start + e.compressedSize)
    if (e.method === 0) return raw
    if (e.method !== 8) throw new ZipError('Kiểu nén ZIP không hỗ trợ')
    return inflateRaw(raw, e.size)
  }

  return {
    entries,
    bytes,
    async text(name) {
      const b = await bytes(name)
      return b ? decoder.decode(b) : null
    },
  }
}

async function inflateRaw(data: Uint8Array, expectedSize: number): Promise<Uint8Array> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > expectedSize) {
      await reader.cancel()
      throw new ZipError('Nội dung giải nén quá lớn')
    }
    chunks.push(value)
  }
  if (total !== expectedSize) throw new ZipError('Mục ZIP chưa đầy đủ')
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

/** Ghép đường dẫn tương đối trong gói Office: ("word/document.xml", "media/a.png") -> "word/media/a.png". */
export function resolvePath(fromFile: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = fromFile.split('/').slice(0, -1)
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop()
    else if (seg !== '.' && seg !== '') parts.push(seg)
  }
  return parts.join('/')
}
