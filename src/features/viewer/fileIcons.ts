import {
  File,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Presentation,
  type LucideIcon,
} from 'lucide-react'
import type { FileKind } from './lib/fileKind'

const ICONS: Partial<Record<FileKind, LucideIcon>> = {
  pdf: FileText,
  docx: FileText,
  markdown: FileText,
  text: FileText,
  image: FileImage,
  audio: FileAudio,
  video: FileVideo,
  code: FileCode2,
  json: FileCode2,
  html: FileCode2,
  csv: FileSpreadsheet,
  xlsx: FileSpreadsheet,
  pptx: Presentation,
}

export const fileIcon = (kind: FileKind): LucideIcon => ICONS[kind] ?? File

export const KIND_LABEL: Record<FileKind, string> = {
  pdf: 'PDF', image: 'Ảnh', markdown: 'Markdown', code: 'Code', text: 'Văn bản', csv: 'CSV', json: 'JSON', html: 'HTML',
  archive: 'Kho nén', opendocument: 'OpenDocument', epub: 'EPUB', notebook: 'Jupyter',
  audio: 'Âm thanh', video: 'Video', docx: 'Word', xlsx: 'Excel', pptx: 'PowerPoint', unknown: 'File',
}
