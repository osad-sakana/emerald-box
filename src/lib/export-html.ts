// 現在のコードを単一のHTMLファイルとして書き出す。
import { buildDocument } from './preview'
import type { CodeState, PreviewOptions } from './storage'

export const DEFAULT_EXPORT_BASENAME = 'emerald-box'
const MAX_BASENAME_LENGTH = 60

// ユーザーコード内の閉じタグが埋め込み先の <script>/<style> を途中で終わらせないよう、
// `\/` に置き換える（JS文字列・CSSどちらでも同じ意味として解釈される）。
const escapeClosing = (code: string, tag: 'script' | 'style'): string =>
  code.replace(new RegExp(`</(${tag})`, 'gi'), '<\\/$1')

// `<!--` の後に `<script` が現れるとHTMLパーサが「二重エスケープ」状態に入り、閉じタグ `</script>` でも
// ブロックが終わらなくなる。この組み合わせのときだけ `<!--` を `<\!--` にする
// （`i<scripts.length` のような通常のコードを壊さないため、無条件には置換しない）。
const escapeScript = (code: string): string => {
  const closed = escapeClosing(code, 'script')
  return /<!--[\s\S]*<script/i.test(closed) ? closed.replace(/<!--/g, '<\\!--') : closed
}

// 書き出し用のHTML文字列を組み立てる。JSを含めた完成形（プレビューの「JS実行」と同じ構成）。
export function buildExportHtml(state: CodeState, options: PreviewOptions): string {
  return buildDocument(
    {
      html: state.html,
      css: escapeClosing(state.css, 'style'),
      javascript: escapeScript(state.javascript),
    },
    true,
    options,
    false
  )
}

// ファイル名として使えない文字（Windows/macOS/Linux共通で危険なもの）と制御文字を除く。
const toSafeBasename = (raw: string): string => {
  const cleaned = Array.from(raw)
    .filter((ch) => ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) !== 0x7f)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\p{Cf}/gu, '')
    .replace(/\s+/g, ' ')
  // 切り詰めてから先頭・末尾のドットと空白を除く（切り詰め位置がドットになるのを防ぐ）。
  return Array.from(cleaned.trim())
    .slice(0, MAX_BASENAME_LENGTH)
    .join('')
    .replace(/^[.\s]+|[.\s]+$/g, '')
}

const codePointOrRaw = (cp: number, raw: string): string =>
  Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : raw

const decodeEntities = (text: string): string =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => codePointOrRaw(parseInt(h, 16), m))
    .replace(/&#(\d+);/g, (m, d) => codePointOrRaw(parseInt(d, 10), m))
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

// HTML内の最初の <title> からファイル名を決める。無い・空・不正なら既定名にする。
export function deriveFileName(html: string): string {
  // コメント・svg・template 内の title を拾わないよう先に除く。
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(svg|template)\b[\s\S]*?<\/\1>/gi, '')
  const match = /<title(?=[\s>/])[^>]*>([\s\S]*?)<\/title>/i.exec(stripped)
  const base = match ? toSafeBasename(decodeEntities(match[1].replace(/<[^>]*>/g, ''))) : ''
  // Windows予約名（CON, NUL.foo 等。最初のドットより前で判定）は避ける。
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
  const name = base === '' || reserved.test(base.split('.')[0].trim()) ? DEFAULT_EXPORT_BASENAME : base
  return `${name}.html`
}

export interface DownloadDeps {
  doc: Pick<Document, 'createElement' | 'body'>
  createObjectURL: (blob: Blob) => string
  revokeObjectURL: (url: string) => void
}

// Blob化してブラウザのダウンロードを起動する。
export function downloadAsHtml(
  state: CodeState,
  options: PreviewOptions,
  deps: DownloadDeps = {
    doc: document,
    createObjectURL: (b) => URL.createObjectURL(b),
    revokeObjectURL: (u) => URL.revokeObjectURL(u),
  }
): string {
  const fileName = deriveFileName(state.html)
  const blob = new Blob([buildExportHtml(state, options)], { type: 'text/html;charset=utf-8' })
  const url = deps.createObjectURL(blob)
  const a = deps.doc.createElement('a')
  a.href = url
  a.download = fileName
  a.style.display = 'none'
  deps.doc.body.appendChild(a)
  a.click()
  a.remove()
  // クリック直後に破棄するとダウンロードが始まらないブラウザがあるため遅延させる。
  setTimeout(() => deps.revokeObjectURL(url), 1000)
  return fileName
}
