// HTML の「ブラウザはエラーにしないが、学習上は直したい」不備を検出する純関数。
// 診断は文字オフセット（start 以上 end 未満）で返し、行・桁への変換は呼び出し側が行う。
import { RAW_TEXT_ELEMENTS, VOID_ELEMENTS } from './auto-close-tag'

export type HtmlLintSeverity = 'warning' | 'info'

export interface HtmlLintIssue {
  readonly start: number
  readonly end: number
  readonly message: string
  readonly severity: HtmlLintSeverity
}

// 終了タグを省略してよい要素（HTML 仕様上は正しい書き方）。閉じ忘れとしては警告しない。
const OPTIONAL_END_TAGS: ReadonlySet<string> = new Set([
  'html', 'head', 'body', 'p', 'li', 'dt', 'dd', 'tr', 'td', 'th',
  'thead', 'tbody', 'tfoot', 'colgroup', 'option', 'optgroup', 'rt', 'rp',
])

const KNOWN_TAGS: ReadonlySet<string> = new Set([
  ...VOID_ELEMENTS,
  ...OPTIONAL_END_TAGS,
  ...RAW_TEXT_ELEMENTS,
  'a', 'abbr', 'address', 'article', 'aside', 'audio', 'b', 'bdi', 'bdo', 'blockquote',
  'button', 'canvas', 'caption', 'cite', 'code', 'data', 'datalist', 'del', 'details',
  'dfn', 'dialog', 'div', 'dl', 'em', 'fieldset', 'figcaption', 'figure', 'footer',
  'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'i', 'iframe', 'ins',
  'kbd', 'label', 'legend', 'main', 'map', 'mark', 'menu', 'meter', 'nav', 'noscript',
  'object', 'ol', 'output', 'picture', 'pre', 'progress', 'q', 's', 'samp', 'search',
  'section', 'select', 'slot', 'small', 'span', 'strong', 'sub', 'summary', 'sup',
  'svg', 'math', 'table', 'template', 'time', 'u', 'ul', 'var', 'video',
  // 非推奨だが学習者が目にしやすく、ブラウザも描画するもの
  'center', 'font', 'marquee', 'big', 'strike', 'tt', 'acronym', 'frame', 'frameset',
])

// 中身が別の名前空間（SVG/MathML）になる要素。内側のタグ名・自己閉じは検査しない。
const FOREIGN_ROOTS: ReadonlySet<string> = new Set(['svg', 'math'])

const NAME_PATTERN = /^[A-Za-z][^\s/>]*/

interface OpenEntry {
  readonly name: string
  readonly start: number
  readonly end: number
}

const issue = (
  start: number,
  end: number,
  message: string,
  severity: HtmlLintSeverity = 'warning',
): HtmlLintIssue => ({ start, end, message, severity })

export const lintHtml = (source: string): HtmlLintIssue[] => {
  const issues: HtmlLintIssue[] = []
  const stack: OpenEntry[] = []
  const seenIds = new Map<string, number>()
  let foreignDepth = 0
  let i = 0

  const closeRawText = (name: string, from: number): number => {
    const re = new RegExp(`</${name}(?=[\\s/>]|$)`, 'i')
    const m = re.exec(source.slice(from))
    return m ? from + m.index : -1
  }

  while (i < source.length) {
    const lt = source.indexOf('<', i)
    if (lt === -1) break
    const next = source.charAt(lt + 1)

    // コメント
    if (source.startsWith('<!--', lt)) {
      const close = source.indexOf('-->', lt + 4)
      if (close === -1) {
        issues.push(issue(lt, lt + 4, 'コメント <!-- が --> で閉じられていません。以降がすべてコメント扱いになります。'))
        break
      }
      i = close + 3
      continue
    }
    // <!DOCTYPE ...> / <?...?> / <![CDATA[
    if (next === '!' || next === '?') {
      const gt = source.indexOf('>', lt)
      if (gt === -1) break
      i = gt + 1
      continue
    }

    // 終了タグ
    if (next === '/' && /[A-Za-z]/.test(source.charAt(lt + 2))) {
      const m = NAME_PATTERN.exec(source.slice(lt + 2))!
      const raw = m[0]
      const name = raw.toLowerCase()
      const nameEnd = lt + 2 + raw.length
      const gt = source.indexOf('>', nameEnd)
      i = gt === -1 ? source.length : gt + 1

      if (VOID_ELEMENTS.has(name)) {
        issues.push(issue(lt, nameEnd, `</${raw}> は不要です。<${raw}> は閉じタグを書かない要素です。`))
        continue
      }
      let idx = -1
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          idx = k
          break
        }
      }
      if (idx === -1) {
        issues.push(issue(lt, nameEnd, `</${raw}> に対応する開始タグ <${raw}> がありません。`))
        continue
      }
      // 内側に残った要素は閉じ忘れ。
      for (let k = stack.length - 1; k > idx; k--) {
        const open = stack[k]
        if (!OPTIONAL_END_TAGS.has(open.name)) {
          issues.push(issue(open.start, open.end, `<${open.name}> が閉じられていません。</${open.name}> を書き忘れていませんか？（</${raw}> の位置で強制的に閉じられます）`))
        }
        if (FOREIGN_ROOTS.has(open.name)) foreignDepth = Math.max(0, foreignDepth - 1)
      }
      if (FOREIGN_ROOTS.has(name)) foreignDepth = Math.max(0, foreignDepth - 1)
      stack.length = idx
      continue
    }

    // 開始タグ
    if (/[A-Za-z]/.test(next)) {
      const m = NAME_PATTERN.exec(source.slice(lt + 1))!
      const raw = m[0]
      const name = raw.toLowerCase()
      const nameEnd = lt + 1 + raw.length
      let p = nameEnd
      let closed = false
      let selfClosing = false
      let brokenQuote = false
      const attrNames = new Set<string>()

      while (p < source.length) {
        while (p < source.length && /\s/.test(source.charAt(p))) p++
        const c = source.charAt(p)
        if (c === '>') {
          closed = true
          p++
          break
        }
        if (c === '/') {
          if (source.charAt(p + 1) === '>') {
            selfClosing = true
            closed = true
            p += 2
            break
          }
          p++
          continue
        }
        if (p >= source.length) break
        // 属性名
        const attrStart = p
        while (p < source.length && !/[\s=/>]/.test(source.charAt(p))) p++
        if (p === attrStart) {
          p++
          continue
        }
        const attrName = source.slice(attrStart, p)
        const lower = attrName.toLowerCase()
        if (attrNames.has(lower)) {
          issues.push(issue(attrStart, p, `属性 ${attrName} が同じタグ内で重複しています。2つ目以降は無視されます。`))
        }
        attrNames.add(lower)
        let q = p
        while (q < source.length && /\s/.test(source.charAt(q))) q++
        if (source.charAt(q) !== '=') continue
        q++
        while (q < source.length && /\s/.test(source.charAt(q))) q++
        const quote = source.charAt(q)
        let value: string
        if (quote === '"' || quote === "'") {
          const endQuote = source.indexOf(quote, q + 1)
          if (endQuote === -1) {
            issues.push(issue(q, q + 1, `属性 ${attrName} の引用符 ${quote} が閉じられていません。以降のコードが属性値として読まれます。`))
            brokenQuote = true
            p = source.length
            break
          }
          value = source.slice(q + 1, endQuote)
          p = endQuote + 1
        } else {
          const vs = q
          while (q < source.length && !/[\s>]/.test(source.charAt(q))) q++
          value = source.slice(vs, q)
          if (value !== '') {
            issues.push(issue(vs, q, `属性値 ${value} が引用符で囲まれていません。${attrName}="${value}" のように " で囲みましょう。`, 'info'))
          }
          p = q
        }
        if (lower === 'id' && value.trim() !== '') {
          const id = value.trim()
          if (seenIds.has(id)) {
            issues.push(issue(lt, nameEnd, `id="${id}" が重複しています。id はページ内で一意にしてください。`))
          } else {
            seenIds.set(id, lt)
          }
        }
      }

      if (!closed) {
        if (!brokenQuote) issues.push(issue(lt, nameEnd, `<${raw} の終わりの > が見つかりません。`))
        break
      }
      i = p

      const inForeign = foreignDepth > 0
      if (!inForeign && !KNOWN_TAGS.has(name) && !name.includes('-') && !name.includes(':')) {
        issues.push(issue(lt, nameEnd, `<${raw}> は HTML にないタグです。つづりを確認してください。`))
      }
      if (VOID_ELEMENTS.has(name)) continue
      if (selfClosing) {
        if (!inForeign && !FOREIGN_ROOTS.has(name)) {
          issues.push(issue(lt, nameEnd, `<${raw} /> のような自己閉じは HTML では無効で、閉じタグを書いたことになりません。</${raw}> を書いてください。`))
        } else {
          continue
        }
      }
      if (RAW_TEXT_ELEMENTS.has(name)) {
        const close = closeRawText(name, i)
        if (close === -1) {
          issues.push(issue(lt, nameEnd, `<${raw}> が閉じられていません。</${raw}> が必要です。`))
          break
        }
        const closeGt = source.indexOf('>', close)
        i = closeGt === -1 ? source.length : closeGt + 1
        continue
      }
      stack.push({ name, start: lt, end: nameEnd })
      if (FOREIGN_ROOTS.has(name)) foreignDepth++
      continue
    }

    // タグではない `<`（例: 1 < 2）
    i = lt + 1
  }

  for (const open of stack) {
    if (!OPTIONAL_END_TAGS.has(open.name)) {
      issues.push(issue(open.start, open.end, `<${open.name}> が閉じられていません。</${open.name}> が必要です。`))
    }
  }
  return [...issues].sort((a, b) => a.start - b.start)
}
