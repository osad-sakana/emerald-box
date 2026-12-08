# CLAUDE.md

このリポジトリで作業する際のガイドラインです。

## プロジェクト概要

**Emerald Box** は、ブラウザだけで完結する HTML/CSS/JS サンドボックス（AI ワークショップ向け）。
完全クライアントサイドの Astro（SSG）アプリで、Monaco Editor・`localStorage` 自動保存・iframe による JS 実行/強制終了を備える。現状の構成は `README.md` を参照（`plan.md` は初期計画のため実装と差異がある）。

## コマンド

> パッケージマネージャは **必ず `pnpm`** を使う（`npm` は使わない）。

```bash
pnpm install      # 依存インストール
pnpm dev          # 開発サーバー（http://localhost:4321）
pnpm test         # 単体テスト（Vitest）
pnpm build        # 本番ビルド（dist/ へ静的出力）
pnpm preview      # ビルド結果のプレビュー
```

- コード変更後は **コミット前に `pnpm test` と `pnpm build` を通す**（Astro が型チェックも行う）。
- 挙動確認は `pnpm dev` を起動し `curl` で配信内容を検証するのが手早い。

## アーキテクチャ

- `src/pages/index.astro` が UI 本体 + クライアントスクリプト。`<script>` 内で Monaco を初期化し全機能を配線する。
- **ペインの概念**: `PaneKey = 'html' | 'css' | 'javascript' | 'preview'`（`src/lib/storage.ts`）。HTML/CSS/JS/プレビューの4ペインを横並びにし、各ペインは表示トグルとガターによるリサイズが可能。
  - 表示状態・サイズ（flex-grow 比率）・コード・レイアウト方向（横並び/縦並び）・講師モード・文字サイズ・プレビューオプション（reset CSS / Tailwind CSS）はそれぞれ別キーで `localStorage` に永続化（`emerald-box:code/panels/sizes/layout/editor-group-size/instructor/font-size/preview-options:v1`）。
  - エディタは `EditorLang`（preview を除く3種）にのみ存在。`preview` を扱う箇所は `isEditorLang()` でガードする。
  - **レイアウトモード**: デフォルトは横並び。「縦並び」では HTML/CSS/JS の3エディタだけを縦積みにし、プレビューは引き続き右側に横並びで残す。`#editor-group` という透過ラッパー（`display: contents`）で実現しており、横並び時はボックスとして存在しないため既存のガター/リサイズロジックが無改造で動く。縦並び時のみ `flex flex-col` に切り替わる。
- **AIワークショップモード**: `?ai-workshop=true`（小文字 `true` のみ）で起動時にオン。講師モードと違い `localStorage` には保存せず、メニュー（`#btn-ai-workshop`）で切り替えると `history.replaceState` で URL のクエリを付け外しする。オン中は `<html data-ai-workshop="true">`（`Layout.astro` の inline script が描画前に付与）で `.eb-hide-in-ai`（パーツ集・ラッピング）を CSS で隠し、`.eb-ai-only`（各ペイン見出しの「貼り付け」/「すべて消して貼り付け」ボタン）を表示する。ドロワーの保存値は書き換えない（`ai-workshop:state` イベントで `setOpen(..., false)`）。純関数は `src/lib/ai-workshop.ts`、全置換は `src/lib/paste-replace.ts`（`setValue` ではなく `executeEdits` で undo 可能）。
- **リセットURL**: `?reset=true`（小文字 `true` のみ）で開くと、起動時（保存データ読み込み前）に `clearCode()` で全保存データを初期化し、`history.replaceState` で `reset` を外した URL（他のクエリ・ハッシュは維持）に置き換える。リロードは不要。純関数・適用処理は `src/lib/reset-url.ts`。確認ダイアログは出さない（仕様）。`applyResetUrl` は冪等で、保存値をモジュール読み込み時に読む `SnippetDrawer.astro` のスクリプトでも先に呼んでいる。同様に読み込み時に保存値を読む新規スクリプトを追加する場合は、先頭で `applyResetUrl` を呼ぶこと。
- `src/lib/preview.ts` の `PreviewController` が iframe を管理。
  - `renderMarkup()`: HTML/CSS のみ反映（ライブプレビュー）。
  - `runWithJs()`: JS を含めて実行（「JS実行」ボタン）。
  - `forceStop()`: iframe を `remove()` → 再生成して暴走スクリプトを停止。
  - `setOptions()`: reset CSS / Tailwind CDN（`PreviewOptions`）の有効・無効を更新。反映には `renderMarkup()` 等の再呼び出しが必要（ハンバーガーメニューのチェックボックスから配線）。
- **単一HTML書き出し**: メニューの `#btn-export-html` → `src/lib/export-html.ts`。`preview.ts` の `buildDocument`（export 済み）をJS込みで再利用し、`</script` `</style` `<!--` 等をエスケープして Blob でダウンロードする。ファイル名は `<title>` 由来（禁止文字・予約名を除去）。書き出したファイルは通常のページとして動くため、プレビューのサンドボックスは効かない。
- **HTML チェック**: `src/lib/html-lint.ts`（純関数 `lintHtml`）が閉じ忘れ・対応しない閉じタグ・未知のタグ・重複 id・属性の引用符漏れ等を文字オフセットで返し、`html-lint-ui.ts` が 300ms デバウンスで HTML モデルに Monaco マーカー（波線、owner `emerald-box-html-lint`）として表示する。`p`/`li` など終了タグ省略可の要素は警告しない。CSS/JS の警告は Monaco 標準の検査に任せ、独自実装はしない。
- `src/lib/storage.ts`: 読み込み/保存とデバウンス。壊れたデータは必ずデフォルトへフォールバックする。
- `src/components/Credits.astro` + `src/lib/licenses.ts`: ライセンス表示モーダル。

## ファイル構成

- `src/pages/index.astro`: UI 本体とクライアントスクリプト。
- `src/components/`: `Header` / `SnippetDrawer`（パーツ集）/ `WrapModal`（タグ包み）/ `Credits`（ライセンス）/ `icons/`。
- `src/lib/`: ロジックは純関数中心で、各 `*.ts` に `*.test.ts` を併置。主なもの: `storage` `preview` `instructor-mode` `diff` `ai-workshop(-ui)` `paste-replace` `reset-url` `snippets` `snippet-*` `wrap-tag` `auto-close-tag` `html-auto-close` `html-lint(-ui)` `format-editors` `editor-theme` `clipboard` `licenses`。
- `pnpm-workspace.yaml` の `overrides` は脆弱性対応で依存を引き上げるためのもの。`package.json` の宣言と lockfile の実バージョンを一致させておく。

## 規約・注意点

- **UI 文言はすべて日本語**で記述する。
- **イミュータブル**に書く（オブジェクトは破壊的変更せず新規生成。例: `panels = { ...panels, [key]: !panels[key] }`）。
- **多数の小さなファイル** を優先（高凝集・低結合）。
- **コミットは1作業ごと**。Conventional Commits（`feat:` `fix:` `chore:` `docs:` 等）で、メッセージは日本語。**attribution（Co-Authored-By）は付けない**。
- 外部依存（Monaco・0xProto フォント）は **CDN からバージョン固定で読み込む**（改ざんリスク低減）。バージョンを上げる際は固定値を更新する。

## ハマりどころ

- **0xProto のフォント名は CSS で必ず引用符で囲む**（`"0xProto"`）。数字始まりのフォント名は無引用だと無効トークンになり適用されない。Tailwind config・Monaco の `fontFamily`・`@font-face` すべてで引用する。
- **プレビュー iframe に `allow-same-origin` を絶対に追加しない**。`allow-scripts` と併用するとサンドボックスが実質無効化される。
- ペインを再表示・リサイズした後は対象エディタの `editor.layout()` を呼んでサイズを再計算する。
- **`#editor-group`(縦並びレイアウト用ラッパー)の `contents`/`hidden` は必ずJS側で排他的に切り替える**。Tailwindのクラス定義順に頼って共存させない（バージョン更新で崩れるため）。

## デプロイ

本番は S3 + CloudFront（https://emerald-box.shisui.tokyo/）。main への push で `.github/workflows/deploy.yml` が自動デプロイする。手順・AWS 構築メモは `docs/deploy.md` を参照。`astro.config.mjs` に `base` は設定しない（ドメイン直下配信）。

## 公開について

完全クライアントサイドで秘密情報を持たず、`public` リポジトリで公開可能。利用 OSS/フォントは MIT / SIL OFL 1.1 で、クレジットはアプリ内モーダルに表示済み。
