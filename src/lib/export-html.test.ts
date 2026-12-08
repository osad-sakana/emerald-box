// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { buildExportHtml, deriveFileName, downloadAsHtml } from './export-html'
import type { CodeState } from './storage'

const opts = { resetCss: false, tailwind: false }
const state: CodeState = {
  html: '<h1>こんにちは</h1>',
  css: 'h1 { color: red; }',
  javascript: 'console.log("日本語")',
}

describe('buildExportHtml', () => {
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
  it('空・記号のみ・予約名は既定名にする', () => {
    expect(deriveFileName('<title>   </title>')).toBe('emerald-box.html')
    expect(deriveFileName('<title>///</title>')).toBe('emerald-box.html')
    expect(deriveFileName('<title>CON</title>')).toBe('emerald-box.html')
  })
  it('長すぎる名前は切り詰める', () => {
    const name = deriveFileName(`<title>${'あ'.repeat(300)}</title>`)
    expect(Array.from(name).length).toBe(80 + '.html'.length)
  })
})

describe('downloadAsHtml', () => {
  it('Blobを作りファイル名付きのリンクをクリックする', async () => {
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
    expect(document.querySelector('a[download]')).toBeNull()
    click.mockRestore()
  })
})
