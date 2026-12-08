// プレビュー iframe の <head> 先頭へ注入する計測コード。
// console.log 等・error・unhandledrejection を parent.postMessage で親へ送る。
// iframe は origin が null のため targetOrigin は '*' にするほかない。
// 受信側（console-bridge.ts）で送信元 window と形式を検証すること。
// 単体で開いた場合（parent === window。HTML書き出し等）は何もしない。
// 描画ごとに PreviewController が実行IDへ置換する。親は現在のIDと一致するメッセージだけ受け付ける。
export const CONSOLE_RUN_ID_PLACEHOLDER = '__EB_RUN_ID__'

export const CONSOLE_CAPTURE_SCRIPT = `<script>
(function () {
  if (window.parent === window) return
  var MAX = 2000
  var MAX_MESSAGES = 1000
  var sent = 0
  function safeJson(v) {
    var stack = [], budget = 5000
    return JSON.stringify(v, function (k, x) {
      if (--budget < 0) return '[省略]'
      if (typeof x === 'bigint') return x + 'n'
      if (typeof x === 'function') return '[関数]'
      if (typeof x === 'number' && x !== x) return 'NaN'
      if (x instanceof Map) return { Map: Array.from(x.entries()) }
      if (x instanceof Set) return { Set: Array.from(x.values()) }
      if (typeof Node !== 'undefined' && x instanceof Node) return x.outerHTML || String(x)
      if (typeof x === 'object' && x !== null) {
        // 祖先だけを辿って本当の循環のみ検出する（同じオブジェクトの再出現は循環ではない）
        while (stack.length && stack[stack.length - 1] !== this) stack.pop()
        if (stack.indexOf(x) !== -1) return '[循環参照]'
        stack.push(x)
      }
      return x
    })
  }
  function str(v) {
    try {
      if (typeof v === 'string') return v
      if (v instanceof Error) return v.stack || (v.name + ': ' + v.message)
      if (typeof v === 'undefined') return 'undefined'
      if (typeof v === 'function' || typeof v === 'symbol') return String(v)
      if (typeof v === 'object' && v !== null) return safeJson(v)
      return String(v)
    } catch (e) {
      try { return String(v) } catch (e2) { return '[表示できない値]' }
    }
  }
  function send(level, text) {
    // 無限ループ等で親ページが固まらないよう、1ドキュメントあたりの送信数に上限を設ける
    if (sent > MAX_MESSAGES) return
    sent++
    try {
      text = sent > MAX_MESSAGES ? '出力が多すぎるため、以降は表示しません。' : String(text)
      if (text.length > MAX) text = text.slice(0, MAX)
      window.parent.postMessage({ source: 'emerald-box:console', runId: '__EB_RUN_ID__', level: sent > MAX_MESSAGES ? 'warn' : level, text: text }, '*')
    } catch (e) {}
  }
  ;['log', 'info', 'debug', 'dir', 'table', 'trace', 'warn', 'error'].forEach(function (name) {
    var level = name === 'dir' || name === 'table' || name === 'trace' ? 'log' : name
    var orig = console[name]
    console[name] = function () {
      send(level, Array.prototype.map.call(arguments, str).join(' '))
      if (orig) return orig.apply(console, arguments)
    }
  })
  var origAssert = console.assert
  console.assert = function (cond) {
    if (!cond) send('error', 'Assertion failed: ' + Array.prototype.slice.call(arguments, 1).map(str).join(' '))
    if (origAssert) return origAssert.apply(console, arguments)
  }
  window.addEventListener('error', function (e) {
    send('error', e.error ? str(e.error) : (e.message + (e.lineno ? ' (' + e.lineno + '行目)' : '')))
  })
  window.addEventListener('unhandledrejection', function (e) {
    send('error', 'Unhandled Promise rejection: ' + str(e.reason))
  })
})()
<\/script>`
