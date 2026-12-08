// iframe を用いたライブプレビューと、JS強制終了（破棄・再生成）の制御。
import { CONSOLE_CAPTURE_SCRIPT, CONSOLE_RUN_ID_PLACEHOLDER } from './console-capture-script'
import { DEFAULT_PREVIEW_OPTIONS, type CodeState, type PreviewOptions } from './storage'

// バージョンを固定する（固定しないと最新版に自動で切り替わり、挙動変化や配信元改ざんの影響を受ける）
const TAILWIND_CDN = 'https://cdn.tailwindcss.com/3.4.17'

// 「Reset CSS」有効時に適用する最小限のブラウザデフォルトリセット。
// ユーザーCSSはbody末尾にあるため、同じ詳細度なら常にこれより優先される
// （ユーザー側の詳細度が低い場合、例えば `* { margin: 8px }` は
//  reset の `body, h1 { margin: 0 }` に負ける点に注意）。
const RESET_CSS = `*, *::before, *::after { box-sizing: border-box; }
body, h1, h2, h3, h4, h5, h6, p, figure, blockquote, dl, dd { margin: 0; }
ul, ol { list-style: none; padding: 0; }
body { min-height: 100vh; line-height: 1.5; }
img, picture { max-width: 100%; display: block; }
input, button, textarea, select { font: inherit; }`

// includeJs=false の間、HTML内の onclick 等から未定義関数を呼ぶと
// ReferenceError が素の Uncaught として出て分かりづらいため、
// 「▶ JS実行」を押すよう案内する警告に差し替える。
const LIVE_PREVIEW_GUARD = `<script>
window.addEventListener('error', function (e) {
  console.warn('JSはまだ実行されていません。「▶ JS実行」を押すとHTMLのonclickなどから呼び出す関数が有効になります。')
  e.preventDefault()
})
<\/script>`

// プレビュー用のHTMLドキュメントを組み立てる。
// includeJs=false のときは <script> を埋め込まない（HTML/CSSのみ反映）。
export function buildDocument(
  state: CodeState,
  includeJs: boolean,
  options: PreviewOptions,
  // false のとき、プレビュー専用のコンソール取得スクリプトを埋め込まない（単一HTML書き出し用）。
  captureConsole = true
): string {
  const js = includeJs ? `<script>\n${state.javascript}\n<\/script>` : ''
  const guard = includeJs ? '' : LIVE_PREVIEW_GUARD
  const tailwindScript = options.tailwind ? `<script src="${TAILWIND_CDN}"><\/script>` : ''
  const resetStyle = options.resetCss ? `<style>${RESET_CSS}</style>` : ''
  // ユーザーCSSはbody末尾に置く: Tailwind CDNは実行後に自身の生成CSSを
  // <head>末尾へ追加するため、<head>内に置くと同じ詳細度のセレクタ（h1等）が
  // Preflightに上書きされてしまう。body末尾ならDOM順序で必ず後に来て勝つ。
  // ただし詳細度が同じ場合に限る。Tailwindのユーティリティクラス（例: text-xl）は
  // 要素セレクタより詳細度が高いため、順序に関係なく引き続き優先される。
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${captureConsole ? CONSOLE_CAPTURE_SCRIPT : ''}
  ${tailwindScript}
  ${resetStyle}
  ${guard}
</head>
<body>
${state.html}
<style>${state.css}</style>
${js}
</body>
</html>`
}

export class PreviewController {
  private host: HTMLElement
  private frame: HTMLIFrameElement
  private options: PreviewOptions
  private onReset: (() => void) | null = null
  private currentRunId = ''
  private runCounter = 0

  constructor(host: HTMLElement, options: PreviewOptions = DEFAULT_PREVIEW_OPTIONS) {
    this.host = host
    this.options = { ...options }
    this.frame = this.createFrame()
  }

  // 現在のプレビュー iframe の window。強制終了で iframe が作り直されるため毎回参照すること。
  get contentWindow(): Window | null {
    return this.frame.contentWindow
  }

  // 現在の描画の実行ID。古いドキュメントから遅れて届いたメッセージを弾くために使う。
  get runId(): string {
    return this.currentRunId
  }

  // 新しいドキュメントを作る直前に呼ばれるコールバックを登録する（コンソール表示の自動クリア用）。
  setOnReset(callback: (() => void) | null): void {
    this.onReset = callback
  }

  // reset CSS / Tailwind CDN の有効・無効を更新する。反映には renderMarkup 等の再呼び出しが必要。
  setOptions(options: PreviewOptions): void {
    this.options = { ...options }
  }

  // プレビュー用の新しいiframeを生成する（sandbox属性付き）。
  private createFrame(): HTMLIFrameElement {
    const frame = document.createElement('iframe')
    frame.className = 'h-full w-full bg-white'
    frame.setAttribute('title', 'プレビュー')
    // allow-scripts: JS実行を許可。allow-same-origin は付けない（安全側）。
    frame.setAttribute('sandbox', 'allow-scripts allow-modals')
    this.host.appendChild(frame)
    return frame
  }

  // 描画ごとに新しい実行IDを発行し、計測コードへ埋め込んだドキュメントを作る。
  private build(state: CodeState, includeJs: boolean): string {
    this.onReset?.()
    this.runCounter += 1
    this.currentRunId = `${Date.now().toString(36)}-${this.runCounter}-${Math.random().toString(36).slice(2)}`
    // 計測コードは head 先頭にあるため最初の1箇所だけ置換する（関数指定で $ の特殊解釈を避ける）
    return buildDocument(state, includeJs, this.options).replace(
      CONSOLE_RUN_ID_PLACEHOLDER,
      () => this.currentRunId,
    )
  }

  // HTML/CSS のみ反映（JSは実行しない）。ライブプレビュー用。
  renderMarkup(state: CodeState): void {
    this.frame.srcdoc = this.build(state, false)
  }

  // JSを含めて実行する。「▶ JS実行」ボタン用。
  runWithJs(state: CodeState): void {
    this.frame.srcdoc = this.build(state, true)
  }

  // 暴走スクリプトを止める。iframeをDOMから完全に削除し、再生成する。
  forceStop(state: CodeState): void {
    this.frame.remove()
    this.frame = this.createFrame()
    this.renderMarkup(state)
  }
}
