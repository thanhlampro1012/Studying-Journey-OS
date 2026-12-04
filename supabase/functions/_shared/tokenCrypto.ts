/**
 * Mã hóa Google Refresh Token bằng AES-256-GCM trước khi lưu vào `user_oauth_tokens` (Bài toán 1, _BLUEPRINT/04).
 *
 * TẠI SAO GCM: vừa giấu nội dung vừa có "con dấu" (auth tag 16 byte). Ai sửa một bit trong DB thì giải mã
 * báo lỗi ngay, không trả ra token rác. Mỗi lần mã hóa dùng IV ngẫu nhiên 12 byte MỚI: dùng lại IV với
 * cùng khóa là lỗ hổng nghiêm trọng của GCM.
 * Khóa (`TOKEN_ENCRYPTION_KEY`, 32 byte dạng base64) chỉ nằm trong secret của Edge Function: lộ cả bảng
 * DB cũng không dùng được token.
 *
 * Chỉ dùng Web Crypto chuẩn -> chạy được trên Deno (Edge Function) và Node (unit test).
 * Định dạng lưu: `iv:authTag:cipherText` (base64), đúng như chú thích cột trong database/001.
 */
const IV_BYTES = 12
const TAG_BYTES = 16

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

/** Khóa 32 byte, nhận dạng hex 64 ký tự (`openssl rand -hex 32`) hoặc base64 (`openssl rand -base64 32`). */
export async function importTokenKey(encodedKey: string): Promise<CryptoKey> {
  const text = encodedKey.trim()
  let raw: Uint8Array<ArrayBuffer>
  if (/^[0-9a-f]{64}$/i.test(text)) {
    raw = new Uint8Array(32)
    for (let i = 0; i < 32; i++) raw[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16)
  } else {
    try {
      raw = fromBase64(text)
    } catch {
      throw new Error('TOKEN_ENCRYPTION_KEY không phải hex hay base64 hợp lệ')
    }
  }
  if (raw.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY phải là 32 byte (AES-256)')
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

export async function encryptToken(plain: string, key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  // Web Crypto trả cipherText + tag nối liền; tách ra để lưu đúng định dạng iv:authTag:cipherText
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)))
  const cipher = sealed.slice(0, sealed.length - TAG_BYTES)
  const tag = sealed.slice(sealed.length - TAG_BYTES)
  return `${toBase64(iv)}:${toBase64(tag)}:${toBase64(cipher)}`
}

export async function decryptToken(stored: string, key: CryptoKey): Promise<string> {
  const parts = stored.split(':')
  if (parts.length !== 3) throw new Error('Token đã mã hóa sai định dạng')
  const [iv, tag, cipher] = parts.map(fromBase64) as [Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>]
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new Error('Token đã mã hóa sai định dạng')
  const sealed = new Uint8Array(cipher.length + TAG_BYTES)
  sealed.set(cipher)
  sealed.set(tag, cipher.length)
  // Sai khóa hoặc dữ liệu bị sửa -> Web Crypto ném lỗi (auth tag không khớp)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed)
  return new TextDecoder().decode(plain)
}
