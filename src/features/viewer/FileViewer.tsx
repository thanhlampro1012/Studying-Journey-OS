/**
 * Chọn trình xem theo loại file. Phần nặng (pdf.js, đọc Office, Markdown/KaTeX) tách chunk riêng:
 * mở ảnh thì không phải tải pdf.js.
 */
import { lazy, Suspense, useMemo, useState } from 'react'
import { button } from '@/components/paper'
import { detectKind, guessMime, isLegacyOffice, type FileKind } from './lib/fileKind'
import { ImageView, MediaView } from './views/MediaViews'

const ContainerView = lazy(() => import('./views/ContainerView'))
const NotebookView = lazy(() => import('./views/NotebookView'))
const PdfView = lazy(() => import('./views/PdfView'))
const OfficeView = lazy(() => import('./views/OfficeViews').then((m) => ({ default: m.OfficeView })))
const text = () => import('./views/TextViews')
const CodeView = lazy(() => text().then((m) => ({ default: m.CodeView })))
const MarkdownFileView = lazy(() => text().then((m) => ({ default: m.MarkdownFileView })))
const JsonView = lazy(() => text().then((m) => ({ default: m.JsonView })))
const CsvView = lazy(() => text().then((m) => ({ default: m.CsvView })))
const HtmlView = lazy(() => text().then((m) => ({ default: m.HtmlView })))

export interface ViewerFile {
  name: string
  mime: string
  data: ArrayBuffer
}

export function fileKindOf(file: ViewerFile): FileKind {
  return detectKind(file.name, file.mime, new Uint8Array(file.data, 0, Math.min(file.data.byteLength, 4096)))
}

export function FileViewer({ file }: { file: ViewerFile }) {
  const kind = useMemo(() => fileKindOf(file), [file])
  const [forceText, setForceText] = useState(false)
  const { name, data } = file
  const mime = guessMime(name, file.mime)

  const body = (() => {
    if (forceText) return <CodeView data={data} name={name} />
    switch (kind) {
      case 'archive':
      case 'epub':
      case 'opendocument':
        return <ContainerView key={name} file={file} kind={kind} />
      case 'notebook':
        return <NotebookView data={data} />
      case 'pdf':
        return <PdfView data={data} />
      case 'image':
        return <ImageView data={data} mime={mime} name={name} />
      case 'audio':
      case 'video':
        return <MediaView data={data} mime={mime} kind={kind} name={name} />
      case 'markdown':
        return <MarkdownFileView data={data} />
      case 'code':
      case 'text':
        return <CodeView data={data} name={name} />
      case 'json':
        return <JsonView data={data} />
      case 'csv':
        return <CsvView data={data} name={name} />
      case 'html':
        return <HtmlView data={data} name={name} />
      case 'docx':
      case 'xlsx':
      case 'pptx':
        return <OfficeView data={data} kind={kind} name={name} />
      default:
        return <UnknownView file={file} onForceText={() => setForceText(true)} />
    }
  })()

  return <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Đang mở {name}…</p>}>{body}</Suspense>
}

export function downloadFile(file: ViewerFile): void {
  const url = URL.createObjectURL(new Blob([file.data], { type: guessMime(file.name, file.mime) }))
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function UnknownView({ file, onForceText }: { file: ViewerFile; onForceText: () => void }) {
  const legacy = isLegacyOffice(file.name)
  return (
    <div className="p-6">
      <p className="hand text-xl text-primary">Chưa xem được loại tệp này ở đây</p>
      <p className="mt-2 max-w-prose text-sm">
        {legacy
          ? 'Đây là tệp Office đời cũ (.doc, .xls, .ppt). Mở bằng Office, lưu lại thành .docx, .xlsx, .pptx hoặc PDF rồi thêm vào.'
          : 'Tải về để mở bằng phần mềm khác, hoặc thử xem phần chữ bên trong.'}
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => downloadFile(file)} className={button.main}>Tải về</button>
        {!legacy && <button type="button" onClick={onForceText} className={button.plain}>Xem phần chữ</button>}
      </div>
    </div>
  )
}
