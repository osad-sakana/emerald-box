// リセットURL（?reset=true）の純関数と適用処理。
// `?reset=true` で開くと保存データを初期化し、reset を外した URL に置き換える。
export const RESET_PARAM = 'reset'

export const parseResetParam = (search: string): boolean =>
  new URLSearchParams(search).get(RESET_PARAM) === 'true'

// 不正な %エンコードでも例外にしない（失敗時は生のキーを返す）。
const safeDecodeKey = (key: string): string => {
  try {
    return decodeURIComponent(key.replace(/\+/g, ' '))
  } catch {
    return key
  }
}

/** 他のクエリとハッシュを保ったまま、reset パラメータを外した URL を返す。 */
export const buildUrlWithoutReset = (href: string): string => {
  const url = new URL(href)
  // searchParams.delete だと残りのクエリが再エンコードされる（%20 → + など）ため、生の文字列から reset の組だけ除く。
  const kept = url.search
    .replace(/^\?/, '')
    .split('&')
    .filter((pair) => pair !== '' && safeDecodeKey(pair.split('=')[0]) !== RESET_PARAM)
  url.search = kept.join('&')
  return url.toString()
}

export interface ResetUrlDeps {
  location: Pick<Location, 'search' | 'href'>
  history: Pick<History, 'replaceState'>
  clear: () => void
}

/**
 * reset=true なら保存データを初期化し、履歴を増やさず reset なしの URL に置き換える。
 * 保存データを読む全スクリプトより前に呼ぶこと（呼び出しは冪等）。初期化に成功した場合は true を返す。
 */
export const applyResetUrl = ({ location, history, clear }: ResetUrlDeps): boolean => {
  if (!parseResetParam(location.search)) return false
  // 失敗してもエディタの起動を妨げない。
  // clear の失敗で URL が残ると毎回消去される恐れがあるため、URL の置き換えは別に必ず試みる。
  let cleared = true
  try {
    clear()
  } catch (error) {
    cleared = false
    console.error('保存データの初期化に失敗しました:', error)
  }
  try {
    history.replaceState(null, '', buildUrlWithoutReset(location.href))
  } catch (error) {
    console.error('リセットURLの置き換えに失敗しました:', error)
  }
  return cleared
}
