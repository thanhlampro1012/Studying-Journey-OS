import { afterEach, describe, expect, it } from 'vitest'
import { LocalDocumentStore, LocalFilesDb } from '@/features/reader/lib/localDocuments'
import {
  checkPdf,
  clampPage,
  displayNameFromFile,
  formatBytes,
  hasPdfSignature,
  readingProgressPct,
} from '@/features/reader/lib/pdfFile'

const enc = (s: string) => new TextEncoder().encode(s)
const fakeFile = (name: string, content: string) => {
  const bytes = enc(content)
  return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.buffer.slice(0) as ArrayBuffer }
}

describe('pdfFile helpers', () => {
  it('nhận diện chữ ký %PDF- (kể cả có byte rác phía trước)', () => {
    expect(hasPdfSignature(enc('%PDF-1.7\n...'))).toBe(true)
    expect(hasPdfSignature(enc('\n\r  %PDF-1.4'))).toBe(true)
    expect(hasPdfSignature(enc('PK\u0003\u0004 docx'))).toBe(false)
    expect(hasPdfSignature(new Uint8Array())).toBe(false)
  })

  it('checkPdf báo lý do cụ thể', () => {
    expect(checkPdf('a.pdf', 0, enc(''))).toEqual({ ok: false, reason: '"a.pdf" là file rỗng' })
    expect(checkPdf('b.pdf', 200 * 1024 * 1024, enc('%PDF-'))).toMatchObject({ ok: false })
    expect(checkPdf('doi-ten.pdf', 10, enc('<html>'))).toEqual({ ok: false, reason: '"doi-ten.pdf" không phải file PDF hợp lệ' })
    expect(checkPdf('ok.pdf', 10, enc('%PDF-1.7'))).toEqual({ ok: true })
  })

  it('tiến độ đọc, kẹp trang, định dạng dung lượng, tên hiển thị', () => {
    expect(readingProgressPct(45, 180)).toBe(25)
    expect(readingProgressPct(3, null)).toBe(0)
    expect(clampPage(0, 10)).toBe(1)
    expect(clampPage(99, 10)).toBe(10)
    expect(clampPage(Number.NaN, 10)).toBe(1)
    expect(formatBytes(1536)).toBe('2 KB')
    expect(formatBytes(5.25 * 1024 * 1024)).toBe('5.3 MB')
    expect(displayNameFromFile('Giao_trinh_Mang_may_tinh.PDF')).toBe('Giao trinh Mang may tinh')
  })
})

describe('LocalDocumentStore', () => {
  const dbs: LocalFilesDb[] = []
  let n = 0
  const setup = () => {
    const db = new LocalFilesDb(`files-test-${++n}`)
    dbs.push(db)
    let t = Date.UTC(2027, 0, 1)
    let id = 0
    return new LocalDocumentStore(db, () => new Date((t += 1000)), () => `00000000-0000-4000-8000-00000000000${++id}`)
  }
  afterEach(async () => {
    await Promise.all(dbs.splice(0).map((db) => db.delete()))
  })

  it('thêm PDF: lưu metadata + nhị phân, từ chối file giả mạo', async () => {
    const store = setup()
    const doc = await store.add(fakeFile('Slide_VLSM.pdf', '%PDF-1.7 nội dung'), 'sub_net')
    expect(doc).toMatchObject({ name: 'Slide VLSM', subjectId: 'sub_net', lastPage: 1, totalPages: null })
    expect(new TextDecoder().decode(await store.getData(doc.id) ?? new ArrayBuffer(0))).toBe('%PDF-1.7 nội dung')
    await expect(store.add(fakeFile('virus.pdf', 'MZ...'), null)).rejects.toThrow('không phải file PDF hợp lệ')
    expect(await store.list()).toHaveLength(1)
  })

  it('nhận mọi loại file (md, csv, ảnh...), lưu MIME; file rỗng vẫn bị từ chối', async () => {
    const store = setup()
    const md = await store.add({ ...fakeFile('Ghi chu.md', '# Tiêu đề'), type: 'text/markdown' }, null)
    expect(md).toMatchObject({ fileName: 'Ghi chu.md', mimeType: 'text/markdown' })
    const csv = await store.add(fakeFile('diem.csv', 'a,b\n1,2'), null)
    expect(csv.fileName).toBe('diem.csv')
    await expect(store.add(fakeFile('rong.txt', ''), null)).rejects.toThrow('rỗng')
    // Đuôi .pdf nhưng không có chữ ký PDF -> vẫn chặn như cũ
    await expect(store.add({ ...fakeFile('gia.pdf', 'MZ'), type: 'application/pdf' }, null)).rejects.toThrow('không phải file PDF hợp lệ')
    expect(await store.list()).toHaveLength(2)
  })

  it('nhớ trang đọc dở và xếp tài liệu vừa mở lên đầu', async () => {
    const store = setup()
    const a = await store.add(fakeFile('a.pdf', '%PDF-a'), null)
    const b = await store.add(fakeFile('b.pdf', '%PDF-b'), 'sub_dsa')
    expect((await store.list()).map((d) => d.id)).toEqual([b.id, a.id])
    await store.saveProgress(a.id, 57, 120)
    expect((await store.list()).map((d) => d.id)).toEqual([a.id, b.id])
    expect(await store.get(a.id)).toMatchObject({ lastPage: 57, totalPages: 120 })
    expect((await store.list({ subjectId: 'sub_dsa' })).map((d) => d.id)).toEqual([b.id])
  })

  it('ghim file Google Drive: tìm lại được theo driveFileId; file tự thêm không bị nhầm', async () => {
    const store = setup()
    await store.add(fakeFile('local.pdf', '%PDF-l'), null)
    const pinned = await store.add(fakeFile('Giao trinh.pdf', '%PDF-d'), 'sub_net', { driveFileId: 'drive-123' })
    expect(await store.findByDriveFileId('drive-123')).toMatchObject({ id: pinned.id, subjectId: 'sub_net' })
    expect(await store.findByDriveFileId('khac')).toBeUndefined()
  })

  it('xóa tài liệu xóa luôn nhị phân; đếm tổng dung lượng', async () => {
    const store = setup()
    const a = await store.add(fakeFile('a.pdf', '%PDF-aaaa'), null)
    await store.add(fakeFile('b.pdf', '%PDF-b'), null)
    expect(await store.totalBytes()).toBe(15)
    await store.remove(a.id)
    expect(await store.getData(a.id)).toBeNull()
    expect(await store.totalBytes()).toBe(6)
  })
})
