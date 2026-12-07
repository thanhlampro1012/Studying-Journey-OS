import { jsPDF } from 'jspdf'
import font from './NotoSans-Regular.ttf?inline'

function pdf(title: string, text: string) {
  const doc = new jsPDF({ compress: true, putOnlyUsedFonts: true })
  doc.addFileToVFS('NotoSans.ttf', font.slice(font.indexOf(',') + 1))
  doc.addFont('NotoSans.ttf', 'NotoSans', 'normal')
  doc.setFont('NotoSans')
  doc.setProperties({ title })
  let y = 22
  function write(value: string, size: number, height: number) {
    doc.setFontSize(size)
    const lines: string[] = doc.splitTextToSize(value.normalize('NFC'), 170)
    for (const line of lines) {
      if (y > 276) { doc.addPage(); y = 22 }
      doc.text(line, 20, y)
      y += height
    }
  }
  write(title, 18, 9)
  y += 3
  write(text, 12, 6)
  return doc.output('arraybuffer')
}

self.onmessage = (event: MessageEvent<{ title: string; text: string }>) => {
  try {
    const data = pdf(event.data.title, event.data.text)
    self.postMessage({ data }, { transfer: [data] })
  } catch (cause) {
    self.postMessage({ error: cause instanceof Error ? cause.message : 'Không tạo được PDF.' })
  }
}
