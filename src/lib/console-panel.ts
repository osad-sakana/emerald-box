// プレビュー下部の折りたたみ式コンソール表示。
// 出力は必ず textContent で描画する（iframe 内コードの文字列を HTML として解釈しない）。
import {
  appendEntry,
  levelLabel,
  type ConsoleEntry,
  type ConsoleLevel,
} from './console-bridge'

export interface ConsolePanelElements {
  readonly toggle: HTMLButtonElement
  readonly count: HTMLElement
  readonly clear: HTMLButtonElement
  readonly body: HTMLElement
}

const LEVEL_CLASS: Record<ConsoleLevel, string> = {
  log: 'text-slate-200',
  info: 'text-sky-300',
  debug: 'text-slate-400',
  warn: 'text-amber-300',
  error: 'text-red-400',
}

export class ConsolePanel {
  private entries: ConsoleEntry[] = []
  private open = false
  private dropped = false

  constructor(private readonly els: ConsolePanelElements) {
    els.toggle.addEventListener('click', () => this.setOpen(!this.open))
    els.clear.addEventListener('click', () => this.clear())
    this.setOpen(false)
    this.updateCount()
  }

  add(entry: ConsoleEntry): void {
    const next = appendEntry(this.entries, entry)
    const dropped = this.entries.length + 1 > next.length
    if (dropped) this.dropped = true
    this.entries = next
    this.els.body.appendChild(this.createRow(entry))
    if (dropped) this.els.body.firstElementChild?.remove()
    this.els.body.scrollTop = this.els.body.scrollHeight
    this.updateCount()
  }

  clear(): void {
    this.entries = []
    this.dropped = false
    this.els.body.replaceChildren()
    this.updateCount()
  }

  setOpen(open: boolean): void {
    this.open = open
    this.els.body.classList.toggle('hidden', !open)
    this.els.toggle.setAttribute('aria-expanded', String(open))
  }

  private createRow(entry: ConsoleEntry): HTMLElement {
    const row = document.createElement('div')
    row.className = `whitespace-pre-wrap break-all border-b border-slate-800 px-3 py-0.5 ${LEVEL_CLASS[entry.level]}`
    if (entry.level === 'warn' || entry.level === 'error') {
      const label = document.createElement('span')
      label.className = 'mr-2 font-bold'
      label.textContent = `[${levelLabel(entry.level)}]`
      row.appendChild(label)
    }
    row.appendChild(document.createTextNode(entry.text))
    return row
  }

  private updateCount(): void {
    const errors = this.entries.filter((e) => e.level === 'error').length
    const total = this.entries.length
    const suffix = this.dropped ? '+' : ''
    this.els.count.textContent = errors > 0 ? `${total}${suffix}（エラー ${errors}）` : `${total}${suffix}`
    this.els.count.classList.toggle('text-red-400', errors > 0)
    this.els.count.classList.toggle('text-slate-500', errors === 0)
    this.els.clear.disabled = total === 0
  }
}
