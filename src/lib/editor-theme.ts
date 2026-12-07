// 対応する括弧・タグ（HTML の <h1></h1>、CSS の {}、JS の () など）のハイライトと
// カーソルの配色。vs-dark を継承し、枠線をやめて淡い背景色にする。
// 枠線だと隣接するカーソルと重なって位置が見えなくなるため。
export const EDITOR_THEME_NAME = 'emerald-dark'

// カーソルはハイライト(エメラルド)と離れたアンバーで、背景に埋もれないようにする。
export const CURSOR_COLOR = '#fbbf24'
export const CURSOR_WIDTH = 2

export const EDITOR_THEME_DATA = {
  base: 'vs-dark' as const,
  inherit: true,
  rules: [],
  colors: {
    'editorCursor.foreground': CURSOR_COLOR,
    'editorBracketMatch.background': '#10b98138',
    'editorBracketMatch.border': '#00000000',
  },
}

type ThemeApi = {
  editor: { defineTheme: (name: string, data: typeof EDITOR_THEME_DATA) => void }
}

export function defineEditorTheme(monaco: ThemeApi): string {
  monaco.editor.defineTheme(EDITOR_THEME_NAME, EDITOR_THEME_DATA)
  return EDITOR_THEME_NAME
}
