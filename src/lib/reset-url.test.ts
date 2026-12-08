import { describe, expect, it, vi } from 'vitest'
import { applyResetUrl, buildUrlWithoutReset, parseResetParam } from './reset-url'

describe('parseResetParam', () => {
  it('reset=true のときだけ true', () => {
    expect(parseResetParam('?reset=true')).toBe(true)
    expect(parseResetParam('?a=1&reset=true')).toBe(true)
    expect(parseResetParam('')).toBe(false)
    expect(parseResetParam('?reset=false')).toBe(false)
    expect(parseResetParam('?reset=TRUE')).toBe(false)
    expect(parseResetParam('?reset')).toBe(false)
  })
})

describe('buildUrlWithoutReset', () => {
  it('reset を外し、他のクエリとハッシュを保つ', () => {
    expect(buildUrlWithoutReset('https://example.com/?reset=true&ai-workshop=true#x')).toBe(
      'https://example.com/?ai-workshop=true#x'
    )
    expect(buildUrlWithoutReset('https://example.com/?reset=true')).toBe('https://example.com/')
  })
})

describe('buildUrlWithoutReset（エンコード・位置）', () => {
  it('他のクエリを再エンコードしない', () => {
    expect(buildUrlWithoutReset('https://example.com/?reset=true&note=a%20b')).toBe(
      'https://example.com/?note=a%20b'
    )
  })
  it('途中・複数の reset を除く', () => {
    expect(buildUrlWithoutReset('https://example.com/?a=1&reset=true&b=2&reset=true')).toBe(
      'https://example.com/?a=1&b=2'
    )
  })
  it('不正な%エンコードが他のキーにあっても例外にならない', () => {
    expect(buildUrlWithoutReset('https://example.com/?reset=true&x=%E0%A4%A')).toBe(
      'https://example.com/?x=%E0%A4%A'
    )
    expect(buildUrlWithoutReset('https://example.com/?%E0%A4%A=1&reset=true')).toBe(
      'https://example.com/?%E0%A4%A=1'
    )
  })
  it('キーがエンコードされた reset も除く', () => {
    expect(buildUrlWithoutReset('https://example.com/?%72eset=true')).toBe('https://example.com/')
  })
  it('ハッシュのみのURLでも壊れない', () => {
    expect(buildUrlWithoutReset('https://example.com/#x')).toBe('https://example.com/#x')
  })
})

describe('applyResetUrl', () => {
  it('clear が例外を投げても例外を伝播しない', () => {
    const replaceState = vi.fn()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = applyResetUrl({
      location: { search: '?reset=true', href: 'https://example.com/?reset=true' },
      history: { replaceState },
      clear: () => {
        throw new Error('x')
      },
    })
    expect(result).toBe(false)
    expect(replaceState).toHaveBeenCalledWith(null, '', 'https://example.com/')
  })

  it('reset=true なら初期化して URL を置き換える', () => {
    const clear = vi.fn()
    const replaceState = vi.fn()
    const result = applyResetUrl({
      location: { search: '?reset=true', href: 'https://example.com/?reset=true' },
      history: { replaceState },
      clear,
    })
    expect(result).toBe(true)
    expect(clear).toHaveBeenCalledTimes(1)
    expect(replaceState).toHaveBeenCalledWith(null, '', 'https://example.com/')
  })

  it('reset がなければ何もしない', () => {
    const clear = vi.fn()
    const replaceState = vi.fn()
    const result = applyResetUrl({
      location: { search: '', href: 'https://example.com/' },
      history: { replaceState },
      clear,
    })
    expect(result).toBe(false)
    expect(clear).not.toHaveBeenCalled()
    expect(replaceState).not.toHaveBeenCalled()
  })
})
