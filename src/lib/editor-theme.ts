// エディタ共通テーマ。カーソルを太いアンバー、対応する括弧・タグを淡い背景色で示す。
// 枠線は使わない（縦線のカーソルが枠の辺に紛れて見えなくなるため）。
export const EDITOR_THEME_NAME = 'emerald-dark'

export const EDITOR_THEME = {
  base: 'vs-dark' as const,
  inherit: true,
  rules: [],
  colors: {
    'editorCursor.foreground': '#fbbf24',
    'editorBracketMatch.background': '#10b98138',
    'editorBracketMatch.border': '#00000000',
  },
}

// 幅2pxの太いカーソル。
export const CURSOR_OPTIONS = {
  cursorStyle: 'line' as const,
  cursorWidth: 2,
}

type ThemeApi = {
  editor: { defineTheme: (name: string, data: typeof EDITOR_THEME) => void }
}

export function defineEditorTheme(monaco: ThemeApi): string {
  monaco.editor.defineTheme(EDITOR_THEME_NAME, EDITOR_THEME)
  return EDITOR_THEME_NAME
}
