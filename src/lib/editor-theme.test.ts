import { describe, expect, it, vi } from 'vitest'
import {
  CURSOR_COLOR,
  EDITOR_THEME_DATA,
  EDITOR_THEME_NAME,
  defineEditorTheme,
} from './editor-theme'

describe('editor-theme', () => {
  it('対応括弧は枠線なし・背景色のみで表示する', () => {
    expect(EDITOR_THEME_DATA.colors['editorBracketMatch.border']).toBe('#00000000')
    expect(EDITOR_THEME_DATA.colors['editorBracketMatch.background']).toMatch(/^#[0-9a-f]{8}$/)
  })

  it('カーソル色はハイライト色と異なる', () => {
    expect(EDITOR_THEME_DATA.colors['editorCursor.foreground']).toBe(CURSOR_COLOR)
    expect(CURSOR_COLOR.toLowerCase()).not.toBe(
      EDITOR_THEME_DATA.colors['editorBracketMatch.background'].slice(0, 7),
    )
  })

  it('defineEditorTheme はテーマを登録して名前を返す', () => {
    const defineTheme = vi.fn()
    expect(defineEditorTheme({ editor: { defineTheme } })).toBe(EDITOR_THEME_NAME)
    expect(defineTheme).toHaveBeenCalledWith(EDITOR_THEME_NAME, EDITOR_THEME_DATA)
  })
})
