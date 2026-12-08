import { describe, expect, it } from 'vitest'
import { browseParams, escapeQuery, FOLDER_MIME, foldersFirst, isOpenable, subjectForPath, toBrowseItem, type BrowseItem } from '@/features/drive/lib/driveBrowse'

const item = (over: Partial<BrowseItem>): BrowseItem => ({
  id: 'x', name: 'x', mimeType: 'application/pdf', isFolder: false, isShortcut: false, sizeBytes: null, modifiedAt: null, ...over,
})

describe('browseParams', () => {
  it('thư mục: con trực tiếp, chưa xóa, thư mục trước rồi tên tự nhiên', () => {
    const p = browseParams({ kind: 'folder', id: 'root' })
    expect(p.get('q')).toBe("'root' in parents and trashed=false")
    expect(p.get('orderBy')).toBe('folder,name_natural')
    expect(p.get('pageToken')).toBeNull()
  })

  it('được chia sẻ / gần đây / trang tiếp theo', () => {
    expect(browseParams({ kind: 'shared' }).get('q')).toBe('sharedWithMe=true and trashed=false')
    expect(browseParams({ kind: 'recent' }).get('orderBy')).toBe('viewedByMeTime desc')
    expect(browseParams({ kind: 'recent' }).get('q')).toContain(`mimeType!='${FOLDER_MIME}'`)
    expect(browseParams({ kind: 'folder', id: 'a' }, 'tok').get('pageToken')).toBe('tok')
  })

  it('tìm kiếm escape dấu nháy và gạch chéo (không phá được câu truy vấn)', () => {
    expect(escapeQuery("it's \\ ok")).toBe("it\\'s \\\\ ok")
    expect(browseParams({ kind: 'search', text: "  Bài 'mạng'  " }).get('q')).toBe("name contains 'Bài \\'mạng\\'' and trashed=false")
  })
})

describe('toBrowseItem', () => {
  it('đổi size chuỗi sang số, thiếu thì null', () => {
    expect(toBrowseItem({ id: 'a', name: 'a.pdf', mimeType: 'application/pdf', size: '2048' }).sizeBytes).toBe(2048)
    expect(toBrowseItem({ id: 'a', name: 'Doc', mimeType: 'application/vnd.google-apps.document' }).sizeBytes).toBeNull()
  })

  it('shortcut trỏ tới thư mục -> đi vào đúng thư mục đích', () => {
    const shortcut = toBrowseItem({
      id: 'sc', name: 'Lối tắt MMT', mimeType: 'application/vnd.google-apps.shortcut',
      shortcutDetails: { targetId: 'folder-1', targetMimeType: FOLDER_MIME },
    })
    expect(shortcut).toMatchObject({ id: 'folder-1', isFolder: true, isShortcut: true })
  })
})

describe('isOpenable', () => {
  it('file thường và Google Docs/Sheets/Slides mở được; Forms và thư mục thì không', () => {
    expect(isOpenable(item({}))).toBe(true)
    expect(isOpenable(item({ mimeType: 'application/vnd.google-apps.spreadsheet' }))).toBe(true)
    expect(isOpenable(item({ mimeType: 'application/vnd.google-apps.form' }))).toBe(false)
    expect(isOpenable(item({ mimeType: FOLDER_MIME, isFolder: true }))).toBe(false)
    expect(isOpenable(item({ mimeType: 'application/vnd.google-apps.shortcut' }))).toBe(false)
  })
})

describe('foldersFirst / subjectForPath', () => {
  it('thư mục lên trước, giữ thứ tự còn lại', () => {
    const out = foldersFirst([item({ id: 'f1' }), item({ id: 'd1', isFolder: true }), item({ id: 'f2' })])
    expect(out.map((i) => i.id)).toEqual(['d1', 'f1', 'f2'])
  })

  it('thư mục gần nhất trên đường dẫn thuộc môn nào thì file thuộc môn đó', () => {
    const subjects = [{ id: 'mmt', driveFolderId: 'A' }, { id: 'lab', driveFolderId: 'B' }, { id: 'none', driveFolderId: null }]
    expect(subjectForPath([{ id: 'root' }, { id: 'A' }, { id: 'B' }, { id: 'C' }], subjects)).toBe('lab')
    expect(subjectForPath([{ id: 'root' }, { id: 'A' }, { id: 'X' }], subjects)).toBe('mmt')
    expect(subjectForPath([{ id: 'root' }], subjects)).toBeNull()
  })
})
