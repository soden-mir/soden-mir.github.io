# SODENMIR_novo

送電世界（SODENMIR）の純静的サイト実装です。ビルドフレームワークや外部 npm パッケージは使用せず、標準の HTML / CSS / JavaScript と Node.js による**事前ベイク型**で運用します。

---

## 1. プロジェクト概要

- **構成**: ビルドツール・バンドラ不要の純静的サイト（GitHub Pages 等にそのまま配置可能）
- **事前ベイク運用**: 画像・パレット・グリフ・ギャラリー等のメタデータは `_scripts/bake.js` で事前に JSON / CSS / JS へ焼き込み（ベイク）し、ブラウザ実行時の負荷と依存を最小化しています。
- **サイト台帳**: 全ページの URL・タイトル・公開状態（`ready` / `wip`）・旧パス解決は `core/site.js` で一元管理しています。

---

## 2. 日常コマンド

ルートディレクトリ（`SODENMIR_novo/`）で以下のコマンドを使用します。

| コマンド / ファイル | 用途 |
| :--- | :--- |
| `preview.bat` | ローカルサーバーを起動し、`http://localhost:8792/` をブラウザで開く（Node.js または Python を使用） |
| `bake.bat` | 全アセット・メタデータを再ベイクする（ダブルクリック実行可、終了後に `pause`） |
| `node _scripts/bake.js` | CLI から直接再ベイクを実行する（Node.js 標準モジュールのみで動作） |

---

## 3. ディレクトリ構成

**命名規則**: トップレベルのカテゴリ棚は**複数形**、`assets/` 配下および各ページ内の素材フォルダは **100% 単数形** で統一しています。

```text
SODENMIR_novo/
├── assets/               # サイト共通アセット（配下は単数形）
│   ├── font/             # Webフォント（TTF/OTF）と font.json
│   ├── glyph/            # グリフ原画（src/）と生成物（glyph.json）
│   ├── image/            # 共通画像（単数9フォルダ）
│   ├── palette/          # パレット原画（src/）と生成物（palette.{json,css,js}）
│   └── sound/            # 音声素材
├── core/                 # 共通シェル・スタイル・台帳・UI部品
│   ├── gallery/          # ギャラリー共通モジュール
│   ├── legacy/           # 現行ツール・サンドボックス用共通UI（alt.css / alt-panels.js 等）
│   ├── reader/           # リーダー共通モジュール
│   ├── base.css          # ベーススタイル
│   ├── theme.css         # テーマスタイル
│   ├── shell.js          # 共通ヘッダー・ナビゲーション等
│   ├── site.js           # サイト台帳（全ページ定義）
│   └── template.html     # 新規ページ用テンプレート
├── games/                # ゲームコンテンツ（複数形）
├── home/                 # ホーム画面
├── pages/                # 固定ページ群（複数形）
├── sandbox/              # 実験・検証用ページ群
├── tools/                # 各種Webツール（複数形）
├── _scripts/             # 運用スクリプト（bake.js / serve.js）
├── bake.bat              # Windows用ベイクランチャー
├── preview.bat           # Windows用ローカルプレビューランチャー
└── index.html            # エントリポイント
```

---

## 4. アセット追加規約

素材を追加・更新した後は、必ず `bake.bat`（または `node _scripts/bake.js`）を実行してください。

### パレット（`assets/palette/src/`）

- **ファイル名**: `<category>_<id>.png`（例: `16colors_pico-8.png`）
- **画像仕様**:
  - **1色 = 1px**、最大 **`16x16px`**
  - インデックスは左上から右へ **0始まり**
  - 空きマスは透明（**`Alpha=0`**）にする
- **自動生成物**: ベイクにより `assets/palette/palette.json` / `palette.css` / `palette.js` が生成されます。
- **CSS での指定例**: `--pal-<id>-<n>` 形式で参照できます。

```css
.example-box {
  background-color: var(--pal-pico-8-0);
  color: var(--pal-pico-8-7);
  border-color: var(--pal-sweetie-16-4);
}
```

### グリフ（`assets/glyph/src/`）

- **ファイル名**: `<WxH>_<kind>_<name>.png`
  - `<kind>` は `font` / `shape` / `symbol` のいずれか
  - 例: `8x8_shape_default.png`, `8x11_font_tenotext-cool.png`
- **自動生成物**: ベイクにより `assets/glyph/glyph.json` が生成されます。

### フォント（`assets/font/`）

- TTF / OTF ファイルを `assets/font/` 直下に配置し、同フォルダ内の `font.json` に定義を記載します。

### 画像（`assets/image/`）

共通画像は用途別に以下の**単数形9フォルダ**へ分類して配置します。

- `avatar`
- `background`
- `brand`
- `button`
- `card`
- `home_card`
- `icon`
- `particle`
- `topbar`

---

## 5. 新ページ・新ツールの追加手順

1. **HTML の作成**:
   - `core/template.html` をコピーし、配置先（例: `pages/<slug>/index.html` または `tools/<slug>/index.html`）に保存します。
   - ページ内の素材ディレクトリを設ける場合も単数形（例: `image/`, `sound/`）で統一します。
2. **台帳への登録**:
   - `core/site.js` の `ITEMS` 配列に 1 エントリ追加します（`id`, `code`, `group`, `category`, `en`, `jp`, `desc`, `guide`, `icon`, `url`, `status` 等）。
   - 作成中・工事中のページは `status: 'wip'` とし、公開準備が整ったら `status: 'ready'` に切り替えます。
3. **必要に応じてベイク**:
   - ギャラリーや共通アセットを追加した場合は `bake.bat`（または `node _scripts/bake.js`）を実行します。
