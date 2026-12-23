import { useEffect, useState } from 'react'
import { FileViewer, fileKindOf, type ViewerFile } from '../FileViewer'
import { readZip, resolvePath, type ZipArchive } from '../lib/zip'
import { DataTable } from './DataTable'

const limit = 8 * 1024 * 1024
function elements(root: Document | Element, name: string) {
  return Array.from(root.getElementsByTagNameNS('*', name))
}
async function xml(zip: ZipArchive, path: string) {
  if ((zip.entries.get(path)?.size ?? Infinity) > limit) throw new Error('Thành phần thiếu hoặc vượt 8 MB.')
  const source = await zip.text(path)
  if (!source) throw new Error('Thiếu nội dung tài liệu.')
  const doc = new DOMParser().parseFromString(source, 'application/xml')
  if (elements(doc, 'parsererror').length) throw new Error('XML trong tài liệu không hợp lệ.')
  return doc
}
interface Section { name: string; path?: string; node?: Element }
interface Package { zip: ZipArchive; sections: Section[] }

async function openPackage(file: ViewerFile, kind: string): Promise<Package> {
  const zip = readZip(file.data)
  if (kind === 'archive') return { zip, sections: [...zip.entries.keys()].filter((p) => !p.endsWith('/')).map((path) => ({ name: path, path })) }
  if (kind === 'epub') {
    const container = await xml(zip, 'META-INF/container.xml')
    const opf = elements(container, 'rootfile')[0]?.getAttribute('full-path') ?? ''
    const book = await xml(zip, opf)
    const manifest = new Map(elements(book, 'item').map((item) => [item.getAttribute('id'), item.getAttribute('href')]))
    const sections = elements(book, 'itemref').flatMap((ref) => {
      const href = manifest.get(ref.getAttribute('idref'))
      return href ? [{ name: decodeURIComponent(href), path: resolvePath(opf, decodeURIComponent(href)) }] : []
    })
    return { zip, sections }
  }
  const content = await xml(zip, 'content.xml')
  const body = elements(content, 'body')[0]
  if (!body) throw new Error('Thiếu nội dung OpenDocument.')
  const sheets = elements(body, 'spreadsheet')[0]
  const slides = elements(body, 'presentation')[0]
  const nodes = sheets ? elements(sheets, 'table') : slides ? elements(slides, 'page') : [body]
  return { zip, sections: nodes.map((node, i) => ({ node, name: node.getAttribute('table:name') || node.getAttribute('draw:name') || (nodes.length === 1 ? file.name : String(i + 1)) })) }
}
interface Page { text?: string; rows?: string[][]; file?: ViewerFile }
async function openSection(pack: Package, section: Section, kind: string): Promise<Page> {
  if (kind === 'archive' && section.path) {
    if ((pack.zip.entries.get(section.path)?.size ?? Infinity) > limit) throw new Error('Chỉ xem trước mục tối đa 8 MB.')
    const b = await pack.zip.bytes(section.path)
    if (!b) throw new Error('Không đọc được mục này.')
    const file = { name: section.name, mime: '', data: new Uint8Array(b).buffer }
    if (['archive', 'epub', 'opendocument'].includes(fileKindOf(file))) return { text: 'Tệp đóng gói lồng nhau. Hãy mở tệp này riêng.' }
    return { file }
  }
  const node = section.node ?? (await xml(pack.zip, section.path ?? '')).documentElement
  if (node.localName === 'table') {
    const rows: string[][] = []
    for (const row of elements(node, 'table-row')) {
      const cells: string[] = []
      for (const cell of Array.from(row.children)) {
        const count = Math.min(128 - cells.length, Number(cell.getAttribute('table:number-columns-repeated') ?? 1))
        for (let i = 0; i < count; i++) cells.push(cell.textContent ?? '')
        if (cells.length >= 128) break
      }
      const copies = Math.min(500 - rows.length, Number(row.getAttribute('table:number-rows-repeated') ?? 1))
      for (let i = 0; i < copies; i++) rows.push(cells)
      if (rows.length === 500) break
    }
    return { rows }
  }
  const paragraphs = Array.from(node.querySelectorAll('*')).filter((n) => /^(p|h|h[1-6]|li|pre)$/.test(n.localName))
  return { text: paragraphs.map((p) => p.textContent).join('\n\n') || node.textContent || 'Trang trống' }
}

export default function ContainerView({ file, kind }: { file: ViewerFile; kind: string }) {
  const [pack, setPack] = useState<Package | null>(null)
  const [index, setIndex] = useState(0)
  const [page, setPage] = useState<Page | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setPack(null); setPage(null); setIndex(0); setError('')
    void openPackage(file, kind).then((p) => { if (live) setPack(p) }).catch((e: Error) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [file, kind])
  useEffect(() => {
    const section = pack?.sections[index]
    if (!pack || !section) return
    let live = true
    setPage(null); setError('')
    void openSection(pack, section, kind).then((p) => { if (live) setPage(p) }).catch((e: Error) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [pack, index, kind])
  return <div className="flex h-full min-h-0 flex-col gap-2 p-3">
    {pack && <select className="min-h-10 rounded-md border border-edge bg-background px-2" aria-label="Chọn mục trong tài liệu" value={index} onChange={(e) => setIndex(Number(e.target.value))}>
      {pack.sections.slice(0, 5000).map((s, i) => <option key={i} value={i}>{s.name}</option>)}</select>}
    {error && <p role="alert">{error}</p>}
    <div className="min-h-0 flex-1 overflow-auto">{page?.file ? <FileViewer key={page.file.name} file={page.file} /> :
      page?.rows ? <DataTable rows={page.rows} letters label={file.name} /> : <p className="whitespace-pre-wrap">{page?.text ?? (pack?.sections.length === 0 ? 'Tệp trống' : '')}</p>}</div>
  </div>
}
