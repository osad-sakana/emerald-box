// HTML エディタに lintHtml の結果を Monaco のマーカー（波線）として表示する配線。
import { lintHtml, type HtmlLintSeverity } from './html-lint'

export const LINT_MARKER_OWNER = 'emerald-box-html-lint'
const DEBOUNCE_MS = 300

interface Position {
  lineNumber: number
  column: number
}

interface ModelLike {
  getValue(): string
  getPositionAt(offset: number): Position
  onDidChangeContent(listener: () => void): { dispose(): void }
}

interface MonacoLike {
  MarkerSeverity: { Warning: number; Info: number }
  editor: {
    setModelMarkers(model: ModelLike, owner: string, markers: unknown[]): void
  }
}

const severityOf = (monaco: MonacoLike, s: HtmlLintSeverity): number =>
  s === 'info' ? monaco.MarkerSeverity.Info : monaco.MarkerSeverity.Warning

export const attachHtmlLint = (
  model: ModelLike,
  monaco: MonacoLike,
  timers: Pick<typeof globalThis, 'setTimeout' | 'clearTimeout'> = globalThis,
): { refresh(): void; dispose(): void } => {
  let timer: ReturnType<typeof setTimeout> | undefined

  const refresh = () => {
    const markers = lintHtml(model.getValue()).map((issue) => {
      const from = model.getPositionAt(issue.start)
      const to = model.getPositionAt(issue.end)
      return {
        severity: severityOf(monaco, issue.severity),
        message: issue.message,
        source: 'HTML チェック',
        startLineNumber: from.lineNumber,
        startColumn: from.column,
        endLineNumber: to.lineNumber,
        endColumn: to.column,
      }
    })
    monaco.editor.setModelMarkers(model, LINT_MARKER_OWNER, markers)
  }

  const subscription = model.onDidChangeContent(() => {
    if (timer !== undefined) timers.clearTimeout(timer)
    timer = timers.setTimeout(refresh, DEBOUNCE_MS)
  })
  refresh()

  return {
    refresh,
    dispose: () => {
      if (timer !== undefined) timers.clearTimeout(timer)
      subscription.dispose()
      monaco.editor.setModelMarkers(model, LINT_MARKER_OWNER, [])
    },
  }
}
