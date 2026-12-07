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

  it('カーソル色はエメラルドのハイライトと色相が離れている', () => {
    expect(EDITOR_THEME_DATA.colors['editorCursor.foreground']).toBe(CURSOR_COLOR)
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      const max = Math.max(r, g, b)
      const d = max - Math.min(r, g, b)
      if (d === 0) return 0
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
      return (h * 60 + 360) % 360
    }
    const highlight = EDITOR_THEME_DATA.colors['editorBracketMatch.background'].slice(0, 7)
    const diff = Math.abs(hue(CURSOR_COLOR) - hue(highlight))
    expect(Math.min(diff, 360 - diff)).toBeGreaterThanOrEqual(60)
  })

  it('defineEditorTheme はテーマを登録して名前を返す', () => {
    const defineTheme = vi.fn()
    expect(defineEditorTheme({ editor: { defineTheme } })).toBe(EDITOR_THEME_NAME)
    expect(defineTheme).toHaveBeenCalledWith(EDITOR_THEME_NAME, EDITOR_THEME_DATA)
  })
})
