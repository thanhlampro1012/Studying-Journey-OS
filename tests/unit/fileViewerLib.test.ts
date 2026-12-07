import { describe, expect, it } from 'vitest'
import { checkFile, codeLanguage, detectKind, guessMime, isLegacyOffice, looksLikeText } from '@/features/viewer/lib/fileKind'
import { columnIndex, parseOffice } from '@/features/viewer/lib/ooxml'
import { decodeText, guessDelimiter, parseCsv, prettyJson } from '@/features/viewer/lib/textFile'
import { decodeEntities, parseXml, textOf, first } from '@/features/viewer/lib/xml'
import { readZip, resolvePath, ZipError } from '@/features/viewer/lib/zip'
import { makeZip, PNG_1PX, sampleDocx, samplePptx, sampleXlsx } from '../fixtures/makeZip'

const bytes = (s: string) => new TextEncoder().encode(s)

describe('detectKind', () => {
  it.each([
    ['bai-giang.pdf', '', 'pdf'],
    ['anh.JPG', '', 'image'],
    ['so-do.svg', '', 'image'],
    ['ghi-chu.md', '', 'markdown'],
    ['main.cpp', '', 'code'],
    ['solve.py', '', 'code'],
    ['diem.csv', '', 'csv'],
    ['data.json', '', 'json'],
    ['index.html', '', 'html'],
    ['bai-hat.mp3', '', 'audio'],
    ['clip.mp4', '', 'video'],
    ['de-cuong.docx', '', 'docx'],
    ['diem.xlsx', '', 'xlsx'],
    ['slide.pptx', '', 'pptx'],
    ['README', 'text/plain', 'text'],
    ['khong-ro', '', 'unknown'],
    ['giáo trình.epub', 'application/zip', 'epub'],
    ['học phí.ods', 'application/zip', 'opendocument'],
    ['thống kê.ipynb', 'application/json', 'notebook'],
    ['số liệu.xlsm', 'application/zip', 'xlsx'],
    ['trình chiếu.ppsx', '', 'pptx'],
    ['tài liệu.cbz', '', 'archive'],
    ['bản đồ.geojson', '', 'json'],
  ])('%s -> %s', (name, mime, kind) => {
    expect(detectKind(name, mime)).toBe(kind)
  })

  it('tin chữ ký nội dung hơn đuôi file', () => {
    expect(detectKind('anh-doi-ten.txt', '', PNG_1PX)).toBe('image')
    expect(detectKind('gia.pdf', '', bytes('hello'))).toBe('unknown') // đuôi .pdf mà không có %PDF
    expect(detectKind('a.docx', '', bytes('not a zip'))).toBe('unknown')
    expect(detectKind('Makefile', '', bytes('all:\n\tgcc main.c'))).toBe('text')
    expect(detectKind('blob.bin', '', new Uint8Array([0, 1, 2, 3]))).toBe('unknown')
  })

  it('tiện ích phụ', () => {
    expect(codeLanguage('a.ts')).toBe('typescript')
    expect(isLegacyOffice('cu.doc')).toBe(true)
    expect(looksLikeText(bytes('xin chào'))).toBe(true)
    expect(checkFile('x', 0)).toMatchObject({ ok: false })
    expect(guessMime('a.png')).toBe('image/png')
    expect(guessMime('a.png', 'image/webp')).toBe('image/webp')
  })
})

describe('xml', () => {
  it('đọc thẻ, thuộc tính, entity, CDATA; bỏ comment và khai báo', () => {
    const root = parseXml('<?xml version="1.0"?><!-- c --><a x="1 &amp; 2"><b>A &lt;B&gt; &#272;&#x1EA1;</b><![CDATA[<raw>]]><c/></a>')
    const a = first(root, 'a')
    expect(a?.attrs.x).toBe('1 & 2')
    expect(textOf(first(root, 'b')!)).toBe('A <B> Đạ')
    expect(a?.children).toContain('<raw>')
    expect(decodeEntities('&bogus; &#0;')).toBe('&bogus; ')
  })

  it('XML lỗi (thiếu thẻ đóng) không ném', () => {
    expect(() => parseXml('<a><b>x</a>')).not.toThrow()
  })
})

describe('zip', () => {
  it('đọc entry nén và không nén; file không phải zip -> ZipError', async () => {
    for (const deflate of [false, true]) {
      const zip = readZip(await makeZip({ 'a.txt': 'xin chào', 'thu-muc/b.bin': new Uint8Array([1, 2, 3]) }, deflate))
      expect(await zip.text('a.txt')).toBe('xin chào')
      expect([...((await zip.bytes('thu-muc/b.bin')) ?? [])]).toEqual([1, 2, 3])
      expect(await zip.bytes('khong-co')).toBeNull()
    }
    expect(() => readZip(new ArrayBuffer(100))).toThrow(ZipError)
  })

  it('resolvePath', () => {
    expect(resolvePath('word/document.xml', 'media/a.png')).toBe('word/media/a.png')
    expect(resolvePath('ppt/slides/slide1.xml', '../media/a.png')).toBe('ppt/media/a.png')
    expect(resolvePath('xl/workbook.xml', '/xl/worksheets/s.xml')).toBe('xl/worksheets/s.xml')
  })
})

describe('Office', () => {
  it('Word: tiêu đề (style bản địa hóa), chữ đậm/nghiêng, danh sách, bảng, ảnh — cả khi nén', async () => {
    for (const deflate of [false, true]) {
      const doc = await parseOffice('docx', await sampleDocx(deflate))
      if (doc.kind !== 'docx') throw new Error('sai loại')
      expect(doc.blocks[0]).toEqual({ type: 'heading', level: 1, runs: [{ text: 'Chương 1: Mạng máy tính' }] })
      expect(doc.blocks[1]).toEqual({ type: 'paragraph', runs: [{ text: 'TCP ', bold: true }, { text: '& UDP', italic: true }] })
      expect(doc.blocks[2]).toMatchObject({ type: 'paragraph', list: true })
      expect(doc.blocks[3]).toEqual({ type: 'table', rows: [['Tầng', 'Giao thức'], ['4', 'TCP']] })
      expect(doc.blocks[4]).toEqual({ type: 'image', image: 0 })
      expect(doc.images[0]?.mime).toBe('image/png')
    }
  })

  it('Excel: chuỗi dùng chung (cả nhiều run), số, boolean, ô trống, nhiều sheet', async () => {
    const x = await parseOffice('xlsx', await sampleXlsx())
    if (x.kind !== 'xlsx') throw new Error('sai loại')
    expect(x.sheets.map((s) => s.name)).toEqual(['Điểm', 'Trống'])
    expect(x.sheets[0]?.rows).toEqual([
      ['Họ tên', 'Điểm CK', '', ''],
      ['An', '8.5', '', 'TRUE'],
    ])
    expect(x.sheets[1]?.rows).toEqual([])
    expect(columnIndex('BC12')).toBe(54)
  })

  it('PowerPoint: thứ tự slide theo presentation.xml, tiêu đề, nội dung, ảnh, ghi chú', async () => {
    const p = await parseOffice('pptx', await samplePptx())
    if (p.kind !== 'pptx') throw new Error('sai loại')
    expect(p.slides.map((s) => s.title)).toEqual(['Giới thiệu', 'Tổng kết'])
    expect(p.slides[0]).toMatchObject({ paragraphs: ['Mục tiêu môn học'], images: [0], notes: 'Nhớ điểm danh' })
    expect(p.slides[1]).toMatchObject({ paragraphs: ['Ôn tập'], images: [], notes: '' })
  })

  it('file Office hỏng -> báo lỗi rõ ràng', async () => {
    await expect(parseOffice('docx', await makeZip({ 'khac.xml': '<a/>' }))).rejects.toThrow('Word')
  })
})

describe('văn bản + CSV', () => {
  it('giải mã UTF-8 (bỏ BOM) và UTF-16LE', () => {
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...bytes('Đạt')]).buffer)).toBe('Đạt')
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x41, 0x00]).buffer)).toBe('A')
  })

  it('CSV: ngoặc kép, dấu phẩy và xuống dòng trong ô, CRLF, chấm phẩy kiểu Excel VN', () => {
    expect(parseCsv('a,"b, c","d ""q"""\r\n1,"2\n3",4').rows).toEqual([
      ['a', 'b, c', 'd "q"'],
      ['1', '2\n3', '4'],
    ])
    expect(guessDelimiter('Họ tên;Điểm\nAn;8,5')).toBe(';')
    expect(parseCsv('x\ty\n1\t2').rows).toEqual([['x', 'y'], ['1', '2']])
    expect(parseCsv('1\n2\n3\n4', ',', 2)).toEqual({ rows: [['1'], ['2']], truncated: true })
  })

  it('JSON đẹp / lỗi', () => {
    expect(prettyJson('{"a":1}').text).toBe('{\n  "a": 1\n}')
    expect(prettyJson('{a').error).not.toBeNull()
  })
})
