/**
 * Bộ phân tích XML tối giản cho file Office (XML do máy sinh, rất đều đặn) — chạy được cả trong
 * Web Worker và Node, nơi KHÔNG có DOMParser. Không hỗ trợ DTD/entity tự định nghĩa (Office không dùng).
 */

export interface XmlNode {
  name: string
  attrs: Record<string, string>
  children: (XmlNode | string)[]
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    }
    return ENTITIES[code] ?? whole
  })
}

const ATTR = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g

export function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: '#root', attrs: {}, children: [] }
  const stack: XmlNode[] = [root]
  const tag = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = tag.exec(xml))) {
    const top = stack[stack.length - 1] ?? root
    if (m.index > last) {
      const text = xml.slice(last, m.index)
      if (text.trim() || top.name.endsWith(':t')) top.children.push(decodeEntities(text))
    }
    last = tag.lastIndex
    if (m[1] !== undefined) {
      top.children.push(m[1]) // CDATA giữ nguyên
      continue
    }
    const name = m[3]
    if (!name) continue // comment / khai báo
    if (m[2] === '/') {
      // Thẻ đóng: bật tới đúng thẻ mở (bỏ qua XML lỗi thay vì ném)
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i]?.name === name) {
          stack.length = i
          break
        }
      }
      continue
    }
    const attrs: Record<string, string> = {}
    for (const a of (m[4] ?? '').matchAll(ATTR)) {
      if (a[1]) attrs[a[1]] = decodeEntities(a[3] ?? a[4] ?? '')
    }
    const node: XmlNode = { name, attrs, children: [] }
    top.children.push(node)
    if (m[5] !== '/') stack.push(node)
  }
  return root
}

export const isNode = (c: XmlNode | string): c is XmlNode => typeof c !== 'string'

/** Con trực tiếp có tên `name`. */
export function childrenOf(node: XmlNode, name: string): XmlNode[] {
  return node.children.filter((c): c is XmlNode => isNode(c) && c.name === name)
}

export function child(node: XmlNode, name: string): XmlNode | undefined {
  return childrenOf(node, name)[0]
}

/** Mọi hậu duệ có tên `name` (theo thứ tự tài liệu). */
export function descendants(node: XmlNode, name: string, out: XmlNode[] = []): XmlNode[] {
  for (const c of node.children) {
    if (!isNode(c)) continue
    if (c.name === name) out.push(c)
    descendants(c, name, out)
  }
  return out
}

export function first(node: XmlNode, name: string): XmlNode | undefined {
  for (const c of node.children) {
    if (!isNode(c)) continue
    if (c.name === name) return c
    const found = first(c, name)
    if (found) return found
  }
  return undefined
}

/** Toàn bộ chữ bên trong (nối các nút text). */
export function textOf(node: XmlNode): string {
  return node.children.map((c) => (isNode(c) ? textOf(c) : c)).join('')
}
