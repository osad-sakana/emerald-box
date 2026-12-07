import { describe, expect, it, vi } from 'vitest'
import { CURSOR_OPTIONS, EDITOR_THEME, EDITOR_THEME_NAME, defineEditorTheme } from './editor-theme'

describe('editor-theme', () => {
  it('テーマを定義して名前を返す', () => {
    const defineTheme = vi.fn()
    const name = defineEditorTheme({ editor: { defineTheme } })
    expect(name).toBe(EDITOR_THEME_NAME)
    expect(defineTheme).toHaveBeenCalledWith(EDITOR_THEME_NAME, EDITOR_THEME)
  })

  it('対応括弧は背景色で示し、枠線は透明', () => {
    expect(EDITOR_THEME.colors['editorBracketMatch.background']).toBe('#10b98138')
    expect(EDITOR_THEME.colors['editorBracketMatch.border']).toBe('#00000000')
  })

  it('カーソルはアンバーで幅2px', () => {
    expect(EDITOR_THEME.colors['editorCursor.foreground']).toBe('#fbbf24')
    expect(CURSOR_OPTIONS.cursorWidth).toBe(2)
  })
})
