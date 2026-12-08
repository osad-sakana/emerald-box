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

describe('applyResetUrl', () => {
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
