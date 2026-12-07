/** PDF trong panel xem nhanh: dùng lại pdf.js + PdfViewer của Split Reader (không lưu tiến độ, không tạo thẻ). */
import { useState } from 'react'
import { PdfViewer } from '@/features/reader/PdfViewer'
import { usePdfDocument } from '@/features/reader/usePdfDocument'

export default function PdfView({ data }: { data: ArrayBuffer }) {
  const pdf = usePdfDocument(data)
  const [page, setPage] = useState(1)
  if (pdf.status === 'error') return <p className="p-6 text-sm text-destructive">Không mở được PDF: {pdf.message}</p>
  if (pdf.status !== 'ready') return <p className="p-6 text-sm text-muted-foreground">Đang mở PDF…</p>
  return <PdfViewer pdf={pdf.pdf} page={Math.min(page, pdf.pdf.numPages)} onPageChange={setPage} />
}
