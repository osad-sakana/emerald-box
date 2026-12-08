import { describe, expect, it } from 'vitest'
import {
  appendEntry,
  CONSOLE_MESSAGE_SOURCE,
  isFromFrame,
  levelLabel,
  MAX_CONSOLE_TEXT_LENGTH,
  parseConsoleMessage,
  truncateText,
} from './console-bridge'

const msg = (over: Record<string, unknown> = {}) => ({
  source: CONSOLE_MESSAGE_SOURCE,
  runId: 'r1',
  level: 'log',
  text: 'hello',
  ...over,
})

describe('parseConsoleMessage', () => {
  it('正しい形式なら ConsoleEntry を返す', () => {
    expect(parseConsoleMessage(msg(), 'r1')).toEqual({ level: 'log', text: 'hello' })
    expect(parseConsoleMessage(msg({ level: 'error' }), 'r1')?.level).toBe('error')
  })

  it.each([null, undefined, 'str', 1, [], {}])('オブジェクト以外や空は null: %j', (v) => {
    expect(parseConsoleMessage(v, 'r1')).toBeNull()
  })

  it('source が違えば null', () => {
    expect(parseConsoleMessage(msg({ source: 'other' }), 'r1')).toBeNull()
  })

  it('runId が現在の描画と違えば null（古いドキュメントのメッセージ）', () => {
    expect(parseConsoleMessage(msg({ runId: 'old' }), 'r1')).toBeNull()
    expect(parseConsoleMessage(msg({ runId: undefined }), 'r1')).toBeNull()
  })

  it('level が不正なら null', () => {
    expect(parseConsoleMessage(msg({ level: 'fatal' }), 'r1')).toBeNull()
    expect(parseConsoleMessage(msg({ level: 1 }), 'r1')).toBeNull()
  })

  it('text が文字列でなければ null', () => {
    expect(parseConsoleMessage(msg({ text: 1 }), 'r1')).toBeNull()
    expect(parseConsoleMessage(msg({ text: { a: 1 } }), 'r1')).toBeNull()
  })

  it('長すぎる text は切り詰める', () => {
    const e = parseConsoleMessage(msg({ text: 'a'.repeat(MAX_CONSOLE_TEXT_LENGTH + 500) }), 'r1')
    expect(e!.text.startsWith('a'.repeat(MAX_CONSOLE_TEXT_LENGTH))).toBe(true)
    expect(e!.text.length).toBeLessThan(MAX_CONSOLE_TEXT_LENGTH + 20)
  })
})

describe('truncateText', () => {
  it('上限以下はそのまま', () => {
    expect(truncateText('abc', 3)).toBe('abc')
  })
  it('上限超過は省略記号つき', () => {
    expect(truncateText('abcd', 3)).toBe('abc…（省略）')
  })
})

describe('appendEntry', () => {
  it('元の配列を変更せず追記する', () => {
    const a = [{ level: 'log', text: '1' }] as const
    const b = appendEntry(a, { level: 'warn', text: '2' })
    expect(a).toHaveLength(1)
    expect(b).toHaveLength(2)
  })
  it('上限を超えたら古いものから捨てる', () => {
    let list = appendEntry([], { level: 'log', text: '0' }, 2)
    list = appendEntry(list, { level: 'log', text: '1' }, 2)
    list = appendEntry(list, { level: 'log', text: '2' }, 2)
    expect(list.map((e) => e.text)).toEqual(['1', '2'])
  })
})

describe('isFromFrame', () => {
  const w = {} as Window
  it('同一 window のみ true', () => {
    expect(isFromFrame(w, w)).toBe(true)
    expect(isFromFrame({} as Window, w)).toBe(false)
  })
  it('frame が null や source が null なら false', () => {
    expect(isFromFrame(w, null)).toBe(false)
    expect(isFromFrame(null, null)).toBe(false)
    expect(isFromFrame(null, w)).toBe(false)
  })
})

describe('levelLabel', () => {
  it('日本語ラベル', () => {
    expect(levelLabel('warn')).toBe('警告')
    expect(levelLabel('error')).toBe('エラー')
    expect(levelLabel('log')).toBe('log')
  })
})
