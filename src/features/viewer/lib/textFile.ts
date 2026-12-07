/** Giải mã văn bản + đọc CSV — thuần, test được. */

/** UTF-8 mặc định; có BOM UTF-16 thì giải theo UTF-16. Byte lỗi -> ký tự thay thế (không ném). */
export function decodeText(buffer: ArrayBuffer): string {
  const b = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength))
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer)
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(buffer)
  return new TextDecoder('utf-8').decode(buffer) // TextDecoder tự bỏ BOM UTF-8
}

export const MAX_CSV_ROWS = 5000

/** Đoán dấu phân cách từ dòng đầu: tab, chấm phẩy (Excel Việt Nam hay xuất), hoặc phẩy. */
export function guessDelimiter(text: string): string {
  const nl = text.indexOf('\n')
  const line = text.slice(0, nl === -1 ? 2000 : nl)
  const count = (ch: string) => line.split(ch).length - 1
  const tabs = count('\t')
  const semis = count(';')
  const commas = count(',')
  if (tabs > 0 && tabs >= semis && tabs >= commas) return '\t'
  return semis > commas ? ';' : ','
}

/** CSV theo RFC 4180: ô trong ngoặc kép được chứa dấu phẩy, xuống dòng và "" (ngoặc kép thoát). */
export function parseCsv(text: string, delimiter = guessDelimiter(text), maxRows = MAX_CSV_ROWS): { rows: string[][]; truncated: boolean } {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += ch
      continue
    }
    if (ch === '"' && cell === '') quoted = true
    else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      if (rows.length >= maxRows) return { rows, truncated: i < text.length - 1 }
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return { rows, truncated: false }
}

/** JSON đẹp (thụt 2); không hợp lệ thì trả nguyên văn kèm lỗi. */
export function prettyJson(text: string): { text: string; error: string | null } {
  try {
    return { text: JSON.stringify(JSON.parse(text), null, 2), error: null }
  } catch (e) {
    return { text, error: e instanceof Error ? e.message : 'JSON không hợp lệ' }
  }
}
