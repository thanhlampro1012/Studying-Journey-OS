import { describe, expect, it } from 'vitest'
import { driveFolderUrl, parseDriveFolderInput } from '@/features/subjects/lib/driveFolder'
import { emptySubjectForm, parseSubjectForm } from '@/features/subjects/lib/subjectForm'
import { folderSignature, needsFullSync, readSyncedSignature, writeSyncedSignature } from '@/features/drive/lib/folderLinks'
import { SubjectPatchSchema } from '@/types/domain'

const ID = '18OfRyCX0hmV3njg42MFKk9JX2hzH1RuB'

describe('parseDriveFolderInput — link / ID folder Drive', () => {
  it.each([
    [ID],
    [`  ${ID}  `],
    [`https://drive.google.com/drive/folders/${ID}`],
    [`https://drive.google.com/drive/folders/${ID}?usp=sharing`],
    [`https://drive.google.com/drive/u/1/folders/${ID}`],
    [`https://drive.google.com/open?id=${ID}`],
  ])('đọc được ID từ %s', (input) => {
    expect(parseDriveFolderInput(input)).toEqual({ ok: true, id: ID })
  })

  it('rỗng = gỡ folder (null)', () => {
    expect(parseDriveFolderInput('   ')).toEqual({ ok: true, id: null })
  })

  it('từ chối link file, tên miền lạ, chữ linh tinh', () => {
    expect(parseDriveFolderInput(`https://drive.google.com/file/d/${ID}/view`)).toMatchObject({ ok: false, message: expect.stringContaining('file') })
    expect(parseDriveFolderInput(`https://evil.example.com/drive/folders/${ID}`)).toMatchObject({ ok: false })
    expect(parseDriveFolderInput('mang may tinh')).toMatchObject({ ok: false })
    expect(parseDriveFolderInput('https://drive.google.com/drive/my-drive')).toMatchObject({ ok: false })
  })

  it('driveFolderUrl tạo lại link mở được', () => {
    expect(driveFolderUrl(ID)).toBe(`https://drive.google.com/drive/folders/${ID}`)
  })

  it('form môn: lỗi hiện đúng ô driveFolder; link hợp lệ -> driveFolderId', () => {
    const base = { ...emptySubjectForm(), name: 'Mạng máy tính' }
    expect(parseSubjectForm({ ...base, driveFolder: 'abc' })).toMatchObject({ ok: false, errors: { driveFolder: expect.any(String) } })
    const r = parseSubjectForm({ ...base, driveFolder: `https://drive.google.com/drive/folders/${ID}` })
    expect(r.ok && r.data.driveFolderId).toBe(ID)
  })

  it('patch chỉ đổi tên KHÔNG kèm driveFolderId (không xóa nhầm folder đã gắn)', () => {
    expect(SubjectPatchSchema.parse({ name: 'OS' })).toEqual({ name: 'OS' })
  })
})

describe('folderLinks — khi nào quét lại toàn bộ', () => {
  const memory = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  }

  it('chữ ký không phụ thuộc thứ tự, bỏ qua môn chưa gắn folder', () => {
    const a = folderSignature([{ id: 's2', driveFolderId: 'f2' }, { id: 's1', driveFolderId: 'f1' }, { id: 's3', driveFolderId: null }, { id: 's4' }])
    const b = folderSignature([{ id: 's1', driveFolderId: 'f1' }, { id: 's2', driveFolderId: 'f2' }])
    expect(a).toBe(b)
    expect(a).toBe('s1=f1|s2=f2')
  })

  it('needsFullSync: máy mới chưa gắn folder nào -> không; đổi folder -> có; như cũ -> không', () => {
    expect(needsFullSync('', null)).toBe(false)
    expect(needsFullSync('s1=f1', null)).toBe(true)
    expect(needsFullSync('s1=f2', 's1=f1')).toBe(true)
    expect(needsFullSync('s1=f1', 's1=f1')).toBe(false)
    expect(needsFullSync('', 's1=f1')).toBe(true) // gỡ folder -> quét lại để bỏ gắn môn
  })

  it('lưu theo từng tài khoản', () => {
    const s = memory()
    writeSyncedSignature(s, 'u1', 's1=f1')
    expect(readSyncedSignature(s, 'u1')).toBe('s1=f1')
    expect(readSyncedSignature(s, 'u2')).toBeNull()
  })
})
