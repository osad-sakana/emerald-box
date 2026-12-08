// プレビュー iframe の <head> 先頭へ注入する計測コード。
// console.log 等・error・unhandledrejection を parent.postMessage で親へ送る。
// iframe は origin が null のため targetOrigin は '*' にするほかない。
// 受信側（console-bridge.ts）で送信元 window と形式を検証すること。
// 単体で開いた場合（parent === window。HTML書き出し等）は何もしない。
export const CONSOLE_CAPTURE_SCRIPT = `<script>
(function () {
  if (window.parent === window) return
  var MAX = 2000
  function str(v) {
    try {
      if (typeof v === 'string') return v
      if (v instanceof Error) return v.stack || (v.name + ': ' + v.message)
      if (typeof v === 'undefined') return 'undefined'
      if (typeof v === 'function' || typeof v === 'symbol') return String(v)
      if (typeof v === 'object' && v !== null) return JSON.stringify(v)
      return String(v)
    } catch (e) {
      try { return String(v) } catch (e2) { return '[表示できない値]' }
    }
  }
  function send(level, text) {
    try {
      text = String(text)
      if (text.length > MAX) text = text.slice(0, MAX)
      window.parent.postMessage({ source: 'emerald-box:console', level: level, text: text }, '*')
    } catch (e) {}
  }
  ;['log', 'info', 'debug', 'warn', 'error'].forEach(function (level) {
    var orig = console[level]
    console[level] = function () {
      send(level, Array.prototype.map.call(arguments, str).join(' '))
      if (orig) return orig.apply(console, arguments)
    }
  })
  window.addEventListener('error', function (e) {
    send('error', e.error ? str(e.error) : (e.message + (e.lineno ? ' (' + e.lineno + '行目)' : '')))
  })
  window.addEventListener('unhandledrejection', function (e) {
    send('error', 'Unhandled Promise rejection: ' + str(e.reason))
  })
})()
<\/script>`
