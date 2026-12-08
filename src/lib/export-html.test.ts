// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildExportHtml, deriveFileName, downloadAsHtml } from './export-html'
import { CONSOLE_CAPTURE_SCRIPT, CONSOLE_RUN_ID_PLACEHOLDER } from './console-capture-script'
import { buildDocument } from './preview'
import type { CodeState } from './storage'

const opts = { resetCss: false, tailwind: false }
const state: CodeState = {
  html: '<h1>こんにちは</h1>',
  css: 'h1 { color: red; }',
  javascript: 'console.log("日本語")',
}

describe('buildExportHtml', () => {
  it('プレビュー専用のコンソール取得スクリプトを含めない', () => {
    const out = buildExportHtml(state, opts)
    expect(out).not.toContain(CONSOLE_RUN_ID_PLACEHOLDER)
    expect(out).not.toContain(CONSOLE_CAPTURE_SCRIPT)
    expect(buildDocument(state, true, opts)).toContain(CONSOLE_CAPTURE_SCRIPT)
  })

  it('HTML・CSS・JSを1つのドキュメントに含め、日本語もそのまま保つ', () => {
    const out = buildExportHtml(state, opts)
    expect(out).toContain('<meta charset="utf-8" />')
    expect(out).toContain('<h1>こんにちは</h1>')
    expect(out).toContain('<style>h1 { color: red; }</style>')
    expect(out).toContain('console.log("日本語")')
  })

  it('JSが空でもドキュメントが壊れない', () => {
    const out = buildExportHtml({ html: '', css: '', javascript: '' }, opts)
    expect(out.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(out.trimEnd().endsWith('</html>')).toBe(true)
  })

  it('JS内の <!-- と <script の組み合わせで二重エスケープ状態にならない', () => {
    const out = buildExportHtml({ ...state, javascript: "const s = '<!-- <script>'" }, opts)
    expect(out).toContain("'<\\!-- <script>'")
    expect(out.trimEnd().endsWith('</html>')).toBe(true)
  })

  it('通常のJS（i<scripts.length や正規表現）は変更しない', () => {
    const js = 'for (let i = 0; i<scripts.length; i++) {}\nconst re = /<script>/i'
    const out = buildExportHtml({ ...state, javascript: js }, opts)
    expect(out).toContain(js)
    expect(() => new Function(js)).not.toThrow()
  })

  it('JS内の </script> が埋め込み先を閉じない', () => {
    const out = buildExportHtml({ ...state, javascript: 'const s = "</script><b>"' }, opts)
    const doc = new DOMParser().parseFromString(out, 'text/html')
    expect(doc.querySelector('b')).toBeNull()
    expect(out).toContain('<\\/script><b>')
  })

  it('CSS内の </style> が埋め込み先を閉じない', () => {
    const out = buildExportHtml({ ...state, css: '/* </STYLE> */ h1{}' }, opts)
    expect(out).toContain('<\\/STYLE>')
  })

  it('オプションに応じて Tailwind と Reset CSS を含める', () => {
    const out = buildExportHtml(state, { resetCss: true, tailwind: true })
    expect(out).toContain('cdn.tailwindcss.com/3.4.17')
    expect(out).toContain('box-sizing: border-box')
    expect(buildExportHtml(state, opts)).not.toContain('cdn.tailwindcss.com')
  })
})

describe('deriveFileName', () => {
  it('title が無ければ既定名', () => {
    expect(deriveFileName('<h1>x</h1>')).toBe('emerald-box.html')
  })
  it('日本語タイトルをそのまま使う', () => {
    expect(deriveFileName('<title>自己紹介ページ</title>')).toBe('自己紹介ページ.html')
  })
  it('使えない文字・制御文字・先頭末尾のドットを除く', () => {
    expect(deriveFileName('<title>..a/b\\c:d*e?"fgh|i\u0000j..</title>')).toBe('abcdefghij.html')
  })
  it('コメント・svg 内の title は無視し、実体参照を戻す', () => {
    expect(deriveFileName('<!-- <title>old</title> --><svg><title>Logo</title></svg>')).toBe('emerald-box.html')
    expect(deriveFileName('<title>Tom &amp; Jerry</title>')).toBe('Tom & Jerry.html')
  })
  it('書式制御文字を除き、切り詰め後のドットも除く', () => {
    expect(deriveFileName('<title>a\u202Eb</title>')).toBe('ab.html')
    expect(deriveFileName(`<title>${'a'.repeat(59)}.x</title>`)).toBe(`${'a'.repeat(59)}.html`)
  })
  it('数値文字参照を戻し、<titles> や script 内文字列は無視する', () => {
    expect(deriveFileName('<title>&#12354;&#x3044;</title>')).toBe('あい.html')
    expect(deriveFileName('<titles>x</titles>')).toBe('emerald-box.html')
  })
  it('空・記号のみ・予約名は既定名にする', () => {
    expect(deriveFileName('<title>   </title>')).toBe('emerald-box.html')
    expect(deriveFileName('<title>///</title>')).toBe('emerald-box.html')
    expect(deriveFileName('<title>CON</title>')).toBe('emerald-box.html')
    expect(deriveFileName('<title>NUL.foo</title>')).toBe('emerald-box.html')
  })
  it('長すぎる名前は切り詰める', () => {
    const name = deriveFileName(`<title>${'あ'.repeat(300)}</title>`)
    expect(Array.from(name).length).toBe(60 + '.html'.length)
  })
})

describe('downloadAsHtml', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('Blobを作りファイル名付きのリンクをクリックする', async () => {
    vi.useFakeTimers()
    const createObjectURL = vi.fn(() => 'blob:test')
    const revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const name = downloadAsHtml(
      { ...state, html: '<title>テスト</title>' },
      opts,
      { doc: document, createObjectURL, revokeObjectURL }
    )
    expect(name).toBe('テスト.html')
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0]
    expect(blob.type).toContain('text/html')
    expect(await blob.text()).toContain('<title>テスト</title>')
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
    expect(document.querySelector('a[download]')).toBeNull()
  })
})
