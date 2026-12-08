import { describe, expect, it, vi } from 'vitest'
import { attachHtmlLint, LINT_MARKER_OWNER } from './html-lint-ui'

const setup = (text: string) => {
  let value = text
  let onChange: () => void = () => {}
  const model = {
    getValue: () => value,
    getPositionAt: (offset: number) => {
      const before = value.slice(0, offset).split('\n')
      return { lineNumber: before.length, column: before[before.length - 1].length + 1 }
    },
    onDidChangeContent: (l: () => void) => {
      onChange = l
      return { dispose: vi.fn() }
    },
  }
  const setModelMarkers = vi.fn()
  const monaco = { MarkerSeverity: { Warning: 4, Info: 2 }, editor: { setModelMarkers } }
  return { model, monaco, setModelMarkers, edit: (v: string) => { value = v; onChange() } }
}

describe('attachHtmlLint', () => {
  it('アタッチ時に行・桁へ変換したマーカーを設定する', () => {
    const { model, monaco, setModelMarkers } = setup('<p>a</p>\n<div>')
    attachHtmlLint(model, monaco)
    const [, owner, markers] = setModelMarkers.mock.calls[0]
    expect(owner).toBe(LINT_MARKER_OWNER)
    expect(markers).toEqual([
      expect.objectContaining({ severity: 4, startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: 5 }),
    ])
  })

  it('編集はデバウンスして再検査する', () => {
    vi.useFakeTimers()
    const { model, monaco, setModelMarkers, edit } = setup('<div>')
    attachHtmlLint(model, monaco)
    edit('<div></div>')
    edit('<div></div>')
    expect(setModelMarkers).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(300)
    expect(setModelMarkers).toHaveBeenCalledTimes(2)
    expect(setModelMarkers.mock.calls[1][2]).toEqual([])
    vi.useRealTimers()
  })

  it('dispose でマーカーを消す', () => {
    const { model, monaco, setModelMarkers } = setup('<div>')
    attachHtmlLint(model, monaco).dispose()
    expect(setModelMarkers).toHaveBeenLastCalledWith(model, LINT_MARKER_OWNER, [])
  })
})
