// 現在のコードを単一のHTMLファイルとして書き出す。
import { buildDocument } from './preview'
import type { CodeState, PreviewOptions } from './storage'

export const DEFAULT_EXPORT_BASENAME = 'emerald-box'
const MAX_BASENAME_LENGTH = 80

// ユーザーコード内の閉じタグが埋め込み先の <script>/<style> を途中で終わらせないよう、
// `\/` に置き換える（JS文字列・CSSどちらでも同じ意味として解釈される）。
const escapeClosing = (code: string, tag: 'script' | 'style'): string =>
  code.replace(new RegExp(`</(${tag})`, 'gi'), '<\\/$1')

// 書き出し用のHTML文字列を組み立てる。JSを含めた完成形（プレビューの「JS実行」と同じ構成）。
export function buildExportHtml(state: CodeState, options: PreviewOptions): string {
  return buildDocument(
    {
      html: state.html,
      css: escapeClosing(state.css, 'style'),
      javascript: escapeClosing(state.javascript, 'script'),
    },
    true,
    options
  )
}

// ファイル名として使えない文字（Windows/macOS/Linux共通で危険なもの）と制御文字を除く。
const toSafeBasename = (raw: string): string => {
  const cleaned = Array.from(raw)
    .filter((ch) => ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) !== 0x7f)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim()
  return Array.from(cleaned).slice(0, MAX_BASENAME_LENGTH).join('').trim()
}

// HTML内の最初の <title> からファイル名を決める。無い・空・不正なら既定名にする。
export function deriveFileName(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  const base = match ? toSafeBasename(match[1].replace(/<[^>]*>/g, '')) : ''
  // Windows予約名（CON等）は避ける。
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
  const name = base === '' || reserved.test(base) ? DEFAULT_EXPORT_BASENAME : base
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
