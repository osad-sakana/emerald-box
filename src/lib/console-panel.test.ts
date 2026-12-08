// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { ConsolePanel } from './console-panel'
import { MAX_CONSOLE_ENTRIES } from './console-bridge'

describe('ConsolePanel', () => {
  let els: ConstructorParameters<typeof ConsolePanel>[0]
  let panel: ConsolePanel

  beforeEach(() => {
    document.body.innerHTML =
      '<button id="t"></button><span id="c"></span><button id="x"></button><div id="b"></div>'
    els = {
      toggle: document.getElementById('t') as HTMLButtonElement,
      count: document.getElementById('c')!,
      clear: document.getElementById('x') as HTMLButtonElement,
      body: document.getElementById('b')!,
    }
    panel = new ConsolePanel(els)
  })

  it('初期状態は折りたたみ・件数0・クリア無効', () => {
    expect(els.body.classList.contains('hidden')).toBe(true)
    expect(els.count.textContent).toBe('0')
    expect(els.clear.disabled).toBe(true)
  })

  it('トグルで開閉する', () => {
    els.toggle.click()
    expect(els.body.classList.contains('hidden')).toBe(false)
    expect(els.toggle.getAttribute('aria-expanded')).toBe('true')
    els.toggle.click()
    expect(els.body.classList.contains('hidden')).toBe(true)
  })

  it('HTML として解釈せず textContent で描画する', () => {
    panel.add({ level: 'log', text: '<img src=x onerror=alert(1)><b>x</b>' })
    expect(els.body.querySelector('img')).toBeNull()
    expect(els.body.querySelector('b')).toBeNull()
    expect(els.body.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('エラー件数を表示する', () => {
    panel.add({ level: 'log', text: 'a' })
    panel.add({ level: 'error', text: 'b' })
    expect(els.count.textContent).toBe('2（エラー 1）')
    expect(els.body.textContent).toContain('[エラー]')
  })

  it('ちょうど上限件数では + を付けない', () => {
    for (let i = 0; i < MAX_CONSOLE_ENTRIES; i++) panel.add({ level: 'log', text: 'x' })
    expect(els.count.textContent).toBe(`${MAX_CONSOLE_ENTRIES}`)
  })

  it('上限を超えたら古い行を消す', () => {
    for (let i = 0; i < MAX_CONSOLE_ENTRIES + 5; i++) panel.add({ level: 'log', text: `m${i}` })
    expect(els.body.children).toHaveLength(MAX_CONSOLE_ENTRIES)
    expect(els.count.textContent).toBe(`${MAX_CONSOLE_ENTRIES}+`)
    expect(els.body.firstElementChild!.textContent).toBe('m5')
  })

  it('clear で全消去しクリアボタンが無効になる', () => {
    panel.add({ level: 'log', text: 'a' })
    els.clear.click()
    expect(els.body.children).toHaveLength(0)
    expect(els.count.textContent).toBe('0')
    expect(els.clear.disabled).toBe(true)
  })
})
