// プレビュー iframe 内のコンソール出力（console.* / error / unhandledrejection）を
// 親ページへ安全に受け渡すための純関数群。DOM には触れない。

export type ConsoleLevel = 'log' | 'info' | 'debug' | 'warn' | 'error'

export interface ConsoleEntry {
  readonly level: ConsoleLevel
  readonly text: string
}

// iframe 側の計測コードと共有するメッセージ識別子。
export const CONSOLE_MESSAGE_SOURCE = 'emerald-box:console'
// 保持する最大件数（超えた分は古いものから捨てる）。無限ループ内の console.log 対策。
export const MAX_CONSOLE_ENTRIES = 200
// 1件あたりの最大文字数（超えた分は切り詰める）。
export const MAX_CONSOLE_TEXT_LENGTH = 2000

const LEVELS: readonly ConsoleLevel[] = ['log', 'info', 'debug', 'warn', 'error']

const isLevel = (v: unknown): v is ConsoleLevel =>
  typeof v === 'string' && (LEVELS as readonly string[]).includes(v)

export function truncateText(text: string, max: number = MAX_CONSOLE_TEXT_LENGTH): string {
  return text.length > max ? `${text.slice(0, max)}…（省略）` : text
}

// postMessage の data を検証し、正しい形式のときだけ ConsoleEntry を返す。
// iframe 内のコードは任意の値を送れるため、形式・型・長さをここで必ず確認する。
export function parseConsoleMessage(data: unknown, expectedRunId: string): ConsoleEntry | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  if (d.source !== CONSOLE_MESSAGE_SOURCE) return null
  if (d.runId !== expectedRunId) return null
  if (!isLevel(d.level) || typeof d.text !== 'string') return null
  return { level: d.level, text: truncateText(d.text) }
}

// イミュータブルに追記し、上限を超えたら古いものから落とす。
export function appendEntry(
  entries: readonly ConsoleEntry[],
  entry: ConsoleEntry,
  max: number = MAX_CONSOLE_ENTRIES,
): ConsoleEntry[] {
  const next = [...entries, entry]
  return next.length > max ? next.slice(next.length - max) : next
}

// iframe は origin が null のため event.origin では送信元を判別できない。
// 現在のプレビュー iframe の contentWindow と一致するメッセージだけを受け付ける。
export function isFromFrame(source: unknown, frameWindow: Window | null): boolean {
  return frameWindow !== null && source !== null && source === frameWindow
}

export function levelLabel(level: ConsoleLevel): string {
  switch (level) {
    case 'warn':
      return '警告'
    case 'error':
      return 'エラー'
    default:
      return level
  }
}
