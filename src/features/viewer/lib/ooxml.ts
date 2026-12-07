/**
 * Đọc nội dung file Office Open XML (Word .docx, Excel .xlsx, PowerPoint .pptx) ra cấu trúc đơn giản
 * để hiển thị. Mục tiêu là ĐỌC ĐƯỢC nội dung (chữ, tiêu đề, danh sách, bảng, ảnh, các sheet, các slide),
 * không phải dựng lại y hệt bố cục của Microsoft Office.
 *
 * Thuần (không DOM) -> chạy trong Web Worker để file lớn không làm đơ giao diện, và test được trong Node.
 */
import { child, childrenOf, descendants, first, parseXml, textOf, type XmlNode } from './xml'
import { readZip, resolvePath, type ZipArchive } from './zip'

export interface Run {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
}
export interface OfficeImage {
  bytes: Uint8Array
  mime: string
}
export type DocBlock =
  | { type: 'heading'; level: number; runs: Run[] }
  | { type: 'paragraph'; runs: Run[]; list?: boolean }
  | { type: 'table'; rows: string[][] }
  | { type: 'image'; image: number }
export interface DocxContent {
  kind: 'docx'
  blocks: DocBlock[]
  images: OfficeImage[]
}
export interface Sheet {
  name: string
  rows: string[][]
  truncated: boolean
}
export interface XlsxContent {
  kind: 'xlsx'
  sheets: Sheet[]
}
export interface Slide {
  title: string
  paragraphs: string[]
  images: number[]
  notes: string
}
export interface PptxContent {
  kind: 'pptx'
  slides: Slide[]
  images: OfficeImage[]
}
export type OfficeContent = DocxContent | XlsxContent | PptxContent

export const MAX_SHEET_ROWS = 2000
export const MAX_SHEET_COLS = 60

const IMAGE_MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml',
}

async function xmlOf(zip: ZipArchive, path: string): Promise<XmlNode | null> {
  const text = await zip.text(path)
  return text === null ? null : parseXml(text)
}

/** Bảng quan hệ (rId -> đường dẫn đích) của một phần trong gói Office. */
async function relationships(zip: ZipArchive, part: string): Promise<Map<string, string>> {
  const dir = part.split('/').slice(0, -1).join('/')
  const file = part.split('/').pop() ?? ''
  const rels = await xmlOf(zip, `${dir ? `${dir}/` : ''}_rels/${file}.rels`)
  const map = new Map<string, string>()
  if (!rels) return map
  for (const r of descendants(rels, 'Relationship')) {
    if (r.attrs.Id && r.attrs.Target && r.attrs.TargetMode !== 'External') map.set(r.attrs.Id, resolvePath(part, r.attrs.Target))
  }
  return map
}

/** Ảnh nhúng (chỉ định dạng trình duyệt hiển thị được; EMF/WMF bỏ qua). */
async function loadImage(zip: ZipArchive, path: string | undefined, images: OfficeImage[], cache: Map<string, number>): Promise<number | null> {
  if (!path) return null
  const cached = cache.get(path)
  if (cached !== undefined) return cached
  const mime = IMAGE_MIME[path.split('.').pop()?.toLowerCase() ?? '']
  if (!mime) return null
  const bytes = await zip.bytes(path)
  if (!bytes) return null
  images.push({ bytes: bytes.slice(), mime })
  cache.set(path, images.length - 1)
  return images.length - 1
}

const isOn = (n: XmlNode | undefined) => n !== undefined && !['0', 'false', 'none'].includes(n.attrs['w:val'] ?? '')

// ---------- Word ----------

async function headingStyles(zip: ZipArchive): Promise<Map<string, number>> {
  // styleId (có thể đã bản địa hóa, vd. "u1") -> cấp tiêu đề theo TÊN style ("heading 1", "Title")
  const styles = await xmlOf(zip, 'word/styles.xml')
  const map = new Map<string, number>()
  if (!styles) return map
  for (const s of descendants(styles, 'w:style')) {
    const id = s.attrs['w:styleId']
    const name = (child(s, 'w:name')?.attrs['w:val'] ?? '').toLowerCase()
    const level = name === 'title' ? 1 : Number(/^heading\s*(\d)$/.exec(name)?.[1] ?? 0)
    if (id && level > 0) map.set(id, Math.min(level, 4))
  }
  return map
}

function runsOf(p: XmlNode): Run[] {
  const runs: Run[] = []
  for (const r of descendants(p, 'w:r')) {
    const props = child(r, 'w:rPr')
    let text = ''
    for (const c of r.children) {
      if (typeof c === 'string') continue
      if (c.name === 'w:t') text += textOf(c)
      else if (c.name === 'w:tab') text += '\t'
      else if (c.name === 'w:br' || c.name === 'w:cr') text += '\n'
    }
    if (!text) continue
    runs.push({
      text,
      ...(props && isOn(child(props, 'w:b')) ? { bold: true } : {}),
      ...(props && isOn(child(props, 'w:i')) ? { italic: true } : {}),
      ...(props && isOn(child(props, 'w:u')) ? { underline: true } : {}),
    })
  }
  return runs
}

export async function parseDocx(zip: ZipArchive): Promise<DocxContent> {
  const doc = await xmlOf(zip, 'word/document.xml')
  if (!doc) throw new Error('Không tìm thấy nội dung tài liệu Word')
  const body = first(doc, 'w:body')
  const [levels, rels] = await Promise.all([headingStyles(zip), relationships(zip, 'word/document.xml')])
  const images: OfficeImage[] = []
  const cache = new Map<string, number>()
  const blocks: DocBlock[] = []

  for (const node of body?.children ?? []) {
    if (typeof node === 'string') continue
    if (node.name === 'w:tbl') {
      const rows = childrenOf(node, 'w:tr').map((tr) =>
        childrenOf(tr, 'w:tc').map((tc) => childrenOf(tc, 'w:p').map((p) => runsOf(p).map((r) => r.text).join('')).join('\n')),
      )
      if (rows.length) blocks.push({ type: 'table', rows })
      continue
    }
    if (node.name !== 'w:p') continue
    for (const blip of descendants(node, 'a:blip')) {
      const idx = await loadImage(zip, rels.get(blip.attrs['r:embed'] ?? ''), images, cache)
      if (idx !== null) blocks.push({ type: 'image', image: idx })
    }
    const runs = runsOf(node)
    if (!runs.length) continue
    const props = child(node, 'w:pPr')
    const style = props ? child(props, 'w:pStyle')?.attrs['w:val'] : undefined
    const outline = props ? child(props, 'w:outlineLvl')?.attrs['w:val'] : undefined
    const level = (style && levels.get(style)) || (outline !== undefined ? Math.min(Number(outline) + 1, 4) : 0)
    if (level > 0) blocks.push({ type: 'heading', level, runs })
    else blocks.push({ type: 'paragraph', runs, ...(props && child(props, 'w:numPr') ? { list: true } : {}) })
  }
  return { kind: 'docx', blocks, images }
}

// ---------- Excel ----------

/** "BC12" -> chỉ số cột 0-based (54). */
export function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0].toUpperCase() ?? 'A'
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export async function parseXlsx(zip: ZipArchive): Promise<XlsxContent> {
  const workbook = await xmlOf(zip, 'xl/workbook.xml')
  if (!workbook) throw new Error('Không tìm thấy bảng tính Excel')
  const rels = await relationships(zip, 'xl/workbook.xml')
  const sharedXml = await xmlOf(zip, 'xl/sharedStrings.xml')
  // Chuỗi dùng chung: mỗi <si> có thể gồm nhiều run <r><t>; bỏ phần phiên âm <rPh>
  const shared = sharedXml
    ? descendants(sharedXml, 'si').map((si) =>
        [...childrenOf(si, 't'), ...childrenOf(si, 'r').flatMap((r) => childrenOf(r, 't'))].map(textOf).join(''),
      )
    : []

  const sheets: Sheet[] = []
  for (const s of descendants(workbook, 'sheet')) {
    const path = rels.get(s.attrs['r:id'] ?? '')
    const xml = path ? await xmlOf(zip, path) : null
    if (!xml) continue
    const rows: string[][] = []
    let truncated = false
    for (const row of descendants(xml, 'row')) {
      const r = Number(row.attrs.r ?? rows.length + 1) - 1
      if (r >= MAX_SHEET_ROWS) {
        truncated = true
        break
      }
      const cells: string[] = rows[r] ?? []
      for (const c of childrenOf(row, 'c')) {
        const col = c.attrs.r ? columnIndex(c.attrs.r) : cells.length
        if (col >= MAX_SHEET_COLS) {
          truncated = true
          continue
        }
        const v = child(c, 'v')
        const raw = v ? textOf(v) : ''
        const type = c.attrs.t
        let value = raw
        if (type === 's') value = shared[Number(raw)] ?? ''
        else if (type === 'inlineStr') value = descendants(c, 't').map(textOf).join('')
        else if (type === 'b') value = raw === '1' ? 'TRUE' : 'FALSE'
        cells[col] = value
      }
      rows[r] = cells
    }
    // Hàng trống ở giữa -> mảng rỗng; ô trống -> ''
    const width = Math.max(0, ...rows.map((r) => r?.length ?? 0))
    const dense = Array.from(rows, (r) => Array.from({ length: width }, (_, i) => r?.[i] ?? ''))
    sheets.push({ name: s.attrs.name ?? `Sheet ${sheets.length + 1}`, rows: dense, truncated })
  }
  return { kind: 'xlsx', sheets }
}

// ---------- PowerPoint ----------

function paragraphsOf(node: XmlNode): string[] {
  return descendants(node, 'a:p')
    .map((p) => descendants(p, 'a:t').map(textOf).join(''))
    .filter((t) => t.trim() !== '')
}

export async function parsePptx(zip: ZipArchive): Promise<PptxContent> {
  const pres = await xmlOf(zip, 'ppt/presentation.xml')
  if (!pres) throw new Error('Không tìm thấy bài trình chiếu PowerPoint')
  const rels = await relationships(zip, 'ppt/presentation.xml')
  const images: OfficeImage[] = []
  const cache = new Map<string, number>()
  const slides: Slide[] = []

  for (const id of descendants(pres, 'p:sldId')) {
    const path = rels.get(id.attrs['r:id'] ?? '')
    const xml = path ? await xmlOf(zip, path) : null
    if (!path || !xml) continue
    const slideRels = await relationships(zip, path)
    let title = ''
    const paragraphs: string[] = []
    for (const shape of descendants(xml, 'p:sp')) {
      const ph = first(shape, 'p:ph')
      const texts = paragraphsOf(shape)
      if (!title && ph && ['title', 'ctrTitle'].includes(ph.attrs.type ?? '')) title = texts.join(' ')
      else paragraphs.push(...texts)
    }
    // Bảng trong slide
    for (const table of descendants(xml, 'a:tbl')) {
      for (const tr of descendants(table, 'a:tr')) paragraphs.push(descendants(tr, 'a:tc').map((tc) => paragraphsOf(tc).join(' ')).join(' | '))
    }
    const imgs: number[] = []
    for (const blip of descendants(xml, 'a:blip')) {
      const idx = await loadImage(zip, slideRels.get(blip.attrs['r:embed'] ?? ''), images, cache)
      if (idx !== null && !imgs.includes(idx)) imgs.push(idx)
    }
    // Ghi chú của người trình bày
    const notesPath = [...slideRels.values()].find((p) => p.includes('notesSlide'))
    const notesXml = notesPath ? await xmlOf(zip, notesPath) : null
    const notes = notesXml
      ? descendants(notesXml, 'p:sp')
          .filter((sp) => first(sp, 'p:ph')?.attrs.type === 'body')
          .flatMap(paragraphsOf)
          .join('\n')
      : ''
    slides.push({ title, paragraphs, images: imgs, notes })
  }
  return { kind: 'pptx', slides, images }
}

export async function parseOffice(kind: 'docx' | 'xlsx' | 'pptx', buffer: ArrayBuffer): Promise<OfficeContent> {
  const zip = readZip(buffer)
  if (kind === 'docx') return parseDocx(zip)
  if (kind === 'xlsx') return parseXlsx(zip)
  return parsePptx(zip)
}
