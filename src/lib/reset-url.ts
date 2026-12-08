// リセットURL（?reset=true）の純関数と適用処理。
// `?reset=true` で開くと保存データを初期化し、reset を外した URL に置き換える。
export const RESET_PARAM = 'reset'

export const parseResetParam = (search: string): boolean =>
  new URLSearchParams(search).get(RESET_PARAM) === 'true'

/** 他のクエリとハッシュを保ったまま、reset パラメータを外した URL を返す。 */
export const buildUrlWithoutReset = (href: string): string => {
  const url = new URL(href)
  url.searchParams.delete(RESET_PARAM)
  return url.toString()
}

export interface ResetUrlDeps {
  location: Pick<Location, 'search' | 'href'>
  history: Pick<History, 'replaceState'>
  clear: () => void
}

/**
 * reset=true なら保存データを初期化し、履歴を増やさず reset なしの URL に置き換える。
 * 保存データの読み込みより前に呼ぶこと。初期化を行った場合は true を返す。
 */
export const applyResetUrl = ({ location, history, clear }: ResetUrlDeps): boolean => {
  if (!parseResetParam(location.search)) return false
  clear()
  history.replaceState(null, '', buildUrlWithoutReset(location.href))
  return true
}
