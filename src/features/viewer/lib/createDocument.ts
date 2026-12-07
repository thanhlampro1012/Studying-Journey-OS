import { strToU8, zipSync } from 'fflate'
import { z } from 'zod'

export const Format = z.enum(['pdf', 'tex', 'docx'])
export type Format = z.infer<typeof Format>
const xml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const texEscape = (s: string) => s.replace(/[\\{}#$%&_^~]/g, (c) =>
  ({ '\\': '\\textbackslash{}', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}' })[c] ?? '\\' + c)

function word(title: string, text: string) {
  const paragraph = (s: string) => '<w:p><w:r><w:t xml:space="preserve">' + xml(s) + '</w:t></w:r></w:p>'
  const document = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    [title, ...text.split('\n')].map(paragraph).join('') + '<w:sectPr/></w:body></w:document>'
  const files = zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8(document),
  })
  return new Uint8Array(files).buffer
}

function pdf(title: string, text: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./pdfExport.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<{ data: ArrayBuffer } | { error: string }>) => {
      worker.terminate()
      if ('error' in event.data) reject(new Error(event.data.error))
      else resolve(event.data.data)
    }
    worker.onerror = () => {
      worker.terminate()
      reject(new Error('Không khởi động được trình tạo PDF. Hãy tải lại trang và thử lại.'))
    }
    worker.postMessage({ title, text })
  })
}

export async function createDocument(format: Format, title: string, text: string): Promise<File> {
  const input = z.object({ title: z.string().trim().min(1).max(140), text: z.string().min(1).max(200_000) }).parse({ title, text })
  const name = input.title.replace(/[<>:"/\\|?*]/g, '_') + '.' + format
  if (format === 'docx') return new File([word(input.title, input.text)], name, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
  if (format === 'pdf') return new File([await pdf(input.title, input.text)], name, { type: 'application/pdf' })
  const source = /\\documentclass\b/.test(text) ? text : [
    '% Compile with XeLaTeX or LuaLaTeX', '\\documentclass{article}', '\\usepackage{fontspec}',
    '\\begin{document}', '\\section*{' + texEscape(input.title) + '}', text, '\\end{document}', '',
  ].join('\n')
  return new File([source], name, { type: 'application/x-tex' })
}
