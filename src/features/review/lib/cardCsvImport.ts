/**
 * Nhập bộ thẻ học từ CSV / TSV (tương thích định dạng export của Anki: `Front\tBack` hoặc CSV `front,back`).
 * - Hỗ trợ ô bọc ngoặc kép `""`, xuống dòng trong ngoặc kép, UTF-8 BOM, bỏ dòng chú thích `#...` của Anki.
 * - Chống trùng ngay trong tệp nhập (không phân biệt hoa/thường & khoảng trắng dư ở mặt trước).
 */
export interface ParsedImportCard {
  frontMd: string
  backMd: string
}

export interface CardImportResult {
  cards: ParsedImportCard[]
  skipped: number
}

function parseDelimitedRows(text: string, delimiter: ',' | '\t' | ';'): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"' && field.length === 0) {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function parseAnkiSeparatorDirective(headerLines: readonly string[]): ',' | '\t' | ';' | null {
  for (const line of headerLines) {
    const m = /^#separator\s*:\s*(.+)$/i.exec(line.trim())
    if (!m?.[1]) continue
    const val = m[1].trim().toLowerCase()
    if (val === 'tab' || val === '\\t') return '\t'
    if (val === 'semicolon' || val === ';') return ';'
    if (val === 'comma' || val === ',') return ','
  }
  return null
}

function countUnquotedDelimiters(line: string): { tabs: number; commas: number; semis: number } {
  let inQuotes = false
  let tabs = 0
  let commas = 0
  let semis = 0
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++
      } else {
        inQuotes = !inQuotes
      }
      continue
    }
    if (inQuotes) continue
    if (ch === '\t') tabs++
    else if (ch === ',') commas++
    else if (ch === ';') semis++
  }
  return { tabs, commas, semis }
}

function detectDelimiter(text: string): ',' | '\t' | ';' {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'))
    .slice(0, 8)
  let tabs = 0
  let commas = 0
  let semis = 0
  for (const l of lines) {
    const c = countUnquotedDelimiters(l)
    if (c.tabs > 0) tabs++
    if (c.commas > 0) commas++
    if (c.semis > 0) semis++
  }
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t'
  if (semis > commas && semis > 0) return ';'
  return ','
}

function isHeaderRow(front: string, back: string): boolean {
  const f = front.toLowerCase()
  const b = back.toLowerCase()
  return (
    (f === 'front' || f === 'question' || f === 'mặt trước' || f === 'câu hỏi' || f === 'term') &&
    (b === 'back' || b === 'answer' || b === 'mặt sau' || b === 'đáp án' || b === 'definition')
  )
}

export function normalizeCardFrontKey(front: string): string {
  return front.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function parseCardImportText(rawText: string, existingFrontKeys: ReadonlySet<string> = new Set()): CardImportResult {
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const rawLines = normalized.split('\n')
  // Chỉ bỏ các dòng chú thích `#...` ở ĐẦU tệp (metadata của Anki như #separator:tab, #html:false),
  // tuyệt đối không xóa dòng `#` bên trong thẻ Markdown/code nhiều dòng có bọc ngoặc kép.
  let startIdx = 0
  while (startIdx < rawLines.length) {
    const t = rawLines[startIdx]?.trim() ?? ''
    if (t === '' || t.startsWith('#')) startIdx++
    else break
  }
  const headerDirectiveDelim = parseAnkiSeparatorDirective(rawLines.slice(0, startIdx))
  const bodyText = rawLines.slice(startIdx).join('\n')

  const delimiter = headerDirectiveDelim ?? detectDelimiter(bodyText)
  const rows = parseDelimitedRows(bodyText, delimiter)
  const seen = new Set(existingFrontKeys)
  const cards: ParsedImportCard[] = []
  let skipped = 0
  let checkedHeader = false

  for (let i = 0; i < rows.length; i++) {
    const cols = rows[i]
    if (!cols || cols.every((c) => c.trim() === '')) continue
    const frontMd = (cols[0] ?? '').trim().slice(0, 5_000)
    const backMd = (cols[1] ?? '').trim().slice(0, 10_000)
    if (!checkedHeader) {
      checkedHeader = true
      if (isHeaderRow(frontMd, backMd)) continue
    }
    if (!frontMd || !backMd) {
      skipped++
      continue
    }
    const key = normalizeCardFrontKey(frontMd)
    if (seen.has(key)) {
      skipped++
      continue
    }
    seen.add(key)
    cards.push({ frontMd, backMd })
  }

  return { cards, skipped }
}
