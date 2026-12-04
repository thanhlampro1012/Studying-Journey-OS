import { describe, expect, it } from 'vitest'
import {
  GoogleApiError,
  exchangeCode,
  listAllPdfs,
  listChangesSince,
  planDriveChanges,
  refreshAccessToken,
  toResourceRow,
  type DriveFile,
  type Fetch,
} from '../../supabase/functions/_shared/googleDrive.ts'
import { decryptToken, encryptToken, importTokenKey } from '../../supabase/functions/_shared/tokenCrypto.ts'

const KEY_B64 = btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => i)))
const OTHER_KEY_B64 = btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => 255 - i)))

describe('tokenCrypto — AES-256-GCM', () => {
  it('mã hóa rồi giải mã ra đúng token; mỗi lần mã hóa cho kết quả khác (IV ngẫu nhiên)', async () => {
    const key = await importTokenKey(KEY_B64)
    const a = await encryptToken('1//refresh-token-bí-mật', key)
    const b = await encryptToken('1//refresh-token-bí-mật', key)
    expect(a).not.toBe(b)
    expect(a.split(':')).toHaveLength(3) // iv:authTag:cipherText
    expect(a).not.toContain('refresh')
    expect(await decryptToken(a, key)).toBe('1//refresh-token-bí-mật')
  })

  it('sai khóa hoặc dữ liệu bị sửa -> từ chối giải mã', async () => {
    const key = await importTokenKey(KEY_B64)
    const sealed = await encryptToken('token', key)
    await expect(decryptToken(sealed, await importTokenKey(OTHER_KEY_B64))).rejects.toThrow()
    const [iv, tag, cipher] = sealed.split(':') as [string, string, string]
    const flipped = cipher.startsWith('A') ? `B${cipher.slice(1)}` : `A${cipher.slice(1)}`
    await expect(decryptToken(`${iv}:${tag}:${flipped}`, key)).rejects.toThrow()
    await expect(decryptToken('khong-dung-dinh-dang', key)).rejects.toThrow('sai định dạng')
  })

  it('nhận khóa dạng hex 64 ký tự (cùng khóa với base64 -> giải mã chéo được)', async () => {
    const hex = Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0')).join('')
    const sealed = await encryptToken('t', await importTokenKey(hex))
    expect(await decryptToken(sealed, await importTokenKey(KEY_B64))).toBe('t')
  })

  it('khóa không đủ 32 byte -> báo lỗi rõ ràng', async () => {
    await expect(importTokenKey(btoa('ngan'))).rejects.toThrow('32 byte')
  })
})

/** fetch giả: trả lần lượt các phản hồi, ghi lại URL + body đã gọi. */
function fakeFetch(responses: { status?: number; body: unknown }[]) {
  const calls: { url: string; body: string; auth: string | null }[] = []
  const f: Fetch = async (url, init) => {
    const headers = new Headers(init?.headers)
    calls.push({ url, body: typeof init?.body === 'string' ? init.body : '', auth: headers.get('Authorization') })
    const r = responses.shift()
    if (!r) throw new Error('hết phản hồi giả')
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 })
  }
  return { f, calls }
}

const pdf = (id: string, extra: Partial<DriveFile> = {}): DriveFile => ({ id, name: `${id}.pdf`, mimeType: 'application/pdf', ...extra })
const client = { clientId: 'cid', clientSecret: 'secret' }

describe('Google OAuth', () => {
  it('exchangeCode gửi đúng tham số, đọc được refresh_token', async () => {
    const { f, calls } = fakeFetch([{ body: { access_token: 'at', expires_in: 3599, refresh_token: 'rt', scope: 's' } }])
    const t = await exchangeCode(f, client, 'CODE', 'https://app/drive-callback')
    expect(t).toMatchObject({ access_token: 'at', refresh_token: 'rt' })
    const body = new URLSearchParams(calls[0]!.body)
    expect(Object.fromEntries(body)).toMatchObject({ code: 'CODE', grant_type: 'authorization_code', redirect_uri: 'https://app/drive-callback' })
  })

  it('invalid_grant (người dùng thu hồi quyền) -> GoogleApiError mang mã lỗi', async () => {
    const { f } = fakeFetch([{ status: 400, body: { error: 'invalid_grant', error_description: 'Token has been revoked' } }])
    const err = await refreshAccessToken(f, client, 'rt').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(GoogleApiError)
    expect(err).toMatchObject({ code: 'invalid_grant', status: 400 })
  })

  it('phản hồi sai hình dạng -> lỗi Zod, không dùng dữ liệu rác', async () => {
    const { f } = fakeFetch([{ body: { access_token: 123 } }])
    await expect(refreshAccessToken(f, client, 'rt')).rejects.toThrow()
  })
})

describe('Drive Delta Sync', () => {
  it('listAllPdfs đi hết các trang, gửi access token', async () => {
    const { f, calls } = fakeFetch([
      { body: { files: [pdf('a')], nextPageToken: 'p2' } },
      { body: { files: [pdf('b', { size: '2048' })] } },
    ])
    expect((await listAllPdfs(f, 'AT')).map((x) => x.id)).toEqual(['a', 'b'])
    expect(calls[1]!.url).toContain('pageToken=p2')
    expect(calls[0]!.auth).toBe('Bearer AT')
  })

  it('listChangesSince gom thay đổi nhiều trang và trả newStartPageToken cho lần sau', async () => {
    const { f, calls } = fakeFetch([
      { body: { changes: [{ fileId: 'a', file: pdf('a') }], nextPageToken: 't2' } },
      { body: { changes: [{ fileId: 'b', removed: true }], newStartPageToken: 't3' } },
    ])
    const r = await listChangesSince(f, 'AT', 't1')
    expect(r.nextStartToken).toBe('t3')
    expect(r.changes.map((c) => c.fileId)).toEqual(['a', 'b'])
    expect(calls[0]!.url).toContain('pageToken=t1')
  })

  it('planDriveChanges: chỉ thay đổi cuối của mỗi file có giá trị; xóa / thùng rác / hết là PDF -> đánh dấu xóa', () => {
    const plan = planDriveChanges([
      { fileId: 'a', file: pdf('a', { name: 'cũ.pdf' }) },
      { fileId: 'a', file: pdf('a', { name: 'mới.pdf' }) },
      { fileId: 'b', removed: true },
      { fileId: 'c', file: pdf('c', { trashed: true }) },
      { fileId: 'd', file: { id: 'd', name: 'x.docx', mimeType: 'application/msword' } },
      { fileId: 'e', file: pdf('e') },
      { fileId: 'e', removed: true },
    ])
    expect(plan.upserts.map((f) => f.name)).toEqual(['mới.pdf'])
    expect(plan.removedIds.sort()).toEqual(['b', 'c', 'd', 'e'])
  })

  it('toResourceRow: đổi size chuỗi sang số, không đụng tiến độ đọc', () => {
    expect(toResourceRow('u1', pdf('a', { size: '1048576', modifiedTime: '2027-01-01T00:00:00Z' }))).toEqual({
      user_id: 'u1',
      drive_file_id: 'a',
      file_name: 'a.pdf',
      mime_type: 'application/pdf',
      file_size_bytes: 1048576,
      drive_modified_at: '2027-01-01T00:00:00Z',
      is_deleted: false,
    })
  })
})
