import { describe, expect, it } from 'vitest'
import { lintHtml } from './html-lint'

const msgs = (s: string) => lintHtml(s).map((i) => i.message)

describe('lintHtml: 問題なし', () => {
  it.each([
    ['正しい文書', '<!DOCTYPE html><html><head><title>t</title></head><body><div id="a"><p>x</p></div></body></html>'],
    ['void 要素', '<img src="a.png"><br><input type="text"><hr/>'],
    ['終了タグ省略可の要素', '<ul><li>a<li>b</ul><p>x<p>y'],
    ['コメントと < の文字', '<!-- <div> --> 1 < 2'],
    ['script / style の中身は無視', '<script>if (a<b) { x = "</div>" }</script><style>a>b{}</style>'],
    ['カスタム要素', '<my-card></my-card>'],
    ['SVG 内の自己閉じと独自名', '<svg><path d="M0 0"/><foo/></svg>'],
    ['属性値に > を含む', '<a title="a>b">x</a>'],
    ['大文字小文字の違い', '<DIV></div>'],
    ['ruby', '<ruby>漢<rt>かん</rt></ruby>'],
    ['空文字', ''],
  ])('%s', (_n, src) => {
    expect(lintHtml(src)).toEqual([])
  })
})

describe('lintHtml: 閉じタグ', () => {
  it('閉じ忘れ', () => {
    const [i] = lintHtml('<div>\n<span>a</span>')
    expect(i.message).toContain('<div> が閉じられていません')
    expect([i.start, i.end]).toEqual([0, 4])
  })
  it('対応しない閉じタグ', () => {
    expect(msgs('</div>')[0]).toContain('対応する開始タグ')
  })
  it('入れ違い（内側の閉じ忘れ）', () => {
    const r = msgs('<div><span></div>')
    expect(r).toHaveLength(1)
    expect(r[0]).toContain('<span> が閉じられていません')
  })
  it('void 要素の閉じタグ', () => {
    expect(msgs('<br></br>')[0]).toContain('不要です')
  })
  it('自己閉じの非 void 要素', () => {
    expect(msgs('<div />')).toEqual(
      expect.arrayContaining([expect.stringContaining('自己閉じは HTML では無効')]),
    )
  })
  it('script が閉じられていない', () => {
    expect(msgs('<script>a')[0]).toContain('<script> が閉じられていません')
  })
})

describe('lintHtml: 重複報告・状態の持ち越し', () => {
  it('<dvi /> は 1 件だけ', () => {
    expect(msgs('<dvi />')).toHaveLength(1)
  })
  it('<div /> は自己閉じ警告と閉じ忘れの 2 件', () => {
    expect(msgs('<div />')).toHaveLength(2)
  })
  it('svg を閉じ忘れても、閉じた後の誤りは検出する', () => {
    expect(msgs('<svg></svg><dvi></dvi>')[0]).toContain('HTML にないタグ')
  })
})

describe('lintHtml: タグ・属性', () => {
  it('未知のタグ', () => {
    expect(msgs('<dvi></dvi>')[0]).toContain('HTML にないタグ')
  })
  it('重複 id', () => {
    const r = lintHtml('<div id="a"></div><p id="a"></p>')
    expect(r).toHaveLength(1)
    expect(r[0].message).toContain('id="a" が重複')
    expect(r[0].start).toBe(18)
  })
  it('引用符なし属性値は info', () => {
    const [i] = lintHtml('<div class=box></div>')
    expect(i.severity).toBe('info')
    expect(i.message).toContain('class="box"')
  })
  it('属性の重複', () => {
    expect(msgs('<div class="a" class="b"></div>')[0]).toContain('重複')
  })
  it('引用符が閉じられていない', () => {
    expect(msgs('<div class="a>x</div>')[0]).toContain('引用符')
  })
  it('開始タグの > 漏れ', () => {
    expect(msgs('<div')[0]).toContain('> が見つかりません')
  })
  it('コメントの閉じ忘れ', () => {
    expect(msgs('<!-- a')[0]).toContain('コメント')
  })
  it('結果は位置順', () => {
    const starts = lintHtml('<dvi></dvi><div>').map((i) => i.start)
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
  })
})
