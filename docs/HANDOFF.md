# 專案交接（pixel-sprite-pad）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- **產品名稱**：像素畫工坊 / Pixel Art Pad（9 人陪審團公投榜 #049｜攝影設計與繪畫工藝）
- **專案資料夾／預計儲存庫／Pages 路徑**：`pixel-sprite-pad`（`C:\projects\webApp\pixel-sprite-pad`）
- **對標產品**：Pixel Studio / Aseprite / Piskel
- **80/20 核心定位**：零廣告、零登入、零 Pro 牆的純前端像素畫與動畫精靈編輯器；支援多圖層、調色盤鎖定、對稱繪圖、洋蔥皮與逐幀即時預覽，一鍵匯出放大無鋸齒 PNG、水平精靈圖 PNG、透明循環動畫 GIF（純前端 GIF89a）與多圖層 JSON 備份。
- **裝置策略**：全裝置 RWD（桌面 `1280×800` 三欄整屏工作台；手機 `390×844` 首屏畫布＋兩排以內核心工具列＋3 分頁切換，觸控鈕 ≥ 44px）。

## 使用者已確認的偏好、專案例外及原因
- 使用者當次明確授權一次完成實作、自動化驗收、本機 Git 首次提交、填妥 18 語目錄名稱與交接文件、登記 Local `catalog.mjs` 並釋放鎖。
- **GH 單線解耦**：本對話依規範未執行 `gh repo create`、未推送 GitHub、未啟用 Pages、未修改 `webApps`。
- **Beta 發表標記**：頂部顯示 `v001 · Beta by TaiOne`（`version.js` 嚴格維持 `const RELEASE = 'v001';`）；編輯器 UI 首版提供完整 `en` + `zh-TW` 雙語，保留 18 語基礎殼層與 `tools/directory-names.json` 全部 18 語名稱，轉正前須完成全 18 語精翻與 5 角色黑盒假人驗貨（Persona QA）。
- **R053 分享歸類**：屬創作成果型工具，於「匯出與備份」面板內提供分享作品摘要與 PNG 附件（原生分享優先、剪貼簿降級）。
- **無硬地區限定**：屬 (C) 通用工具，公開清單不加 `data-region`。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：主頁面、SVG 線條圖示、`#helpDialog`（含 `#language`、`web:install`、`#versions`）、`#exportDialog`、`#confirmDialog`、`#toast`（`popover="manual"`）。
- `style.css`：無印低彩度 Design Tokens、桌機三欄與手機分頁 RWD、`prefers-reduced-motion`、`env(safe-area-inset-top)` 安全區。
- `app.js`：多圖層畫布引擎、6 種工具、4 模式對稱、洋蔥皮、40 步 Undo/Redo、調色盤鎖定與重繪、逐幀播放、無鋸齒匯出、JSON 備份／匯入、R053 分享、PWA 安裝引導、全域錯誤逃生出口與 `localStorage` 安全包裝（鍵名 `pixel-sprite-pad.project`、`pixel-sprite-pad.language`，含 `schemaVersion: 1`）。
- `gif.js`：純手寫零依賴 GIF89a + LZW 動畫編碼器（支援透明色、`disposal=2` 防殘影、`NETSCAPE2.0` 無限循環）。
- `samples.js`：內建 4 組調色盤與開箱即用 4 幀 3 圖層「嫩芽史萊姆」16×16 動畫範例。
- `locales.js`：18 語系基礎殼層 + `appTitle` + 完整 `en` / `zh-TW` 編輯器字典。
- `site.js` / `download.js` / `versions.js` / `sw.js`：`webapp-kit` 標準手動更新／雙快取隔離、GoatCounter（`/pixel-sprite-pad/`）、離線單檔下載、歷史版本按需載入。
- `version.js`：`const RELEASE = 'v001';`
- `offline.html`：由 `tools/offline.mjs` 建置，單檔完整離線可執行。
- `icons/app-{180,192,512}.png`：由 `tools/icons.mjs` 自製產生的像素精靈 App 圖示。
- `tools/directory-names.json`：已填妥 18 語系在地名稱。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/prepare-preview.mjs` 產生 `offline.html`，包含完整 MIT 授權全文、`gif.js`、`samples.js`、`locales.js`、`app.js`，無外部 CDN、無 GoatCounter、無 Service Worker。
- `tools/history.mjs` 與 `tools/verify.mjs` 僅白名單放行 `#feedback` 與 R042 `#otherAppsLink`（精確 `https://peterkuo.github.io/webApps/`）。
- 全數程式、圖示、範例像素畫、調色盤與 SVG 圖示皆為原創，採用 MIT License（© 2026 TaiOne）。詳見 [RIGHTS.md](./RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-26 從最新 `webapp-kit` 範本建立並保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 規則快照。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local 測試清單（`webApps.html`）**：待本次收尾時以 `catalog.mjs --add pixel-sprite-pad` 與 `--refresh` 登記。
- **GitHub 公開目錄（`webApps`）**：**尚未登記（待 GH 發布員單線建倉、部署 Pages 後投遞 `directory-queue`）**。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- **預計儲存庫**：`peterkuo/pixel-sprite-pad`（尚未建立，待 GH 發布員處理）
- **分支**：`main`（本機獨立 Git，尚未設遠端）
- **Pages 來源**：`main` 根目錄（待啟用）
- **預計正式網址**：`https://peterkuo.github.io/pixel-sprite-pad/`

## 如何查核線上版本與本機待發布內容
- 線上尚未發布；本機已完成 `v001 · Beta` 驗收與首次提交，待 GH 發布員單線發布後核對遠端 SHA、`version.js`、`offline.html` 與兩份清單。

## 統計、搜尋驗證及索引狀態
- GoatCounter 程式已就緒（`https://taione.goatcounter.com/count`，固定路徑 `/pixel-sprite-pad/`，僅正式站前景連線觸發），尚未上線送出真實請求。
- Google Search Console：尚未驗證（待正式站上線後另案確認）。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：22/22 PASS（含 18 語基礎殼層、en/zh-TW 雙語 UI、GIF89a 編碼、預設 4 幀範例、無重複 id、無寫死根路徑、離線檔隔離、GoatCounter 模擬、Service Worker 雙快取隔離、全互動控件接線）。
- `node ../webapp-kit/tools/stability-lint.mjs pixel-sprite-pad`：PASS（0 error, 0 warn）。
- Headless Edge CDP 端對端驗證：PASS（`1280×800` 桌機零捲軸整屏收納、`390×844` 手機首屏容納畫布＋兩排 ≥46px 工具＋3 分頁＋完整 16 色票、繪圖/Undo/Redo/對稱/調色盤鎖定/圖層增刪 Undo Toast/影格增刪複製/匯出面板/瀏覽器端 GIF89a 編碼/`de` 與 `ar` RTL 零溢位/損毀存檔安全還原/`file://offline.html` 隔離驗證，全數 0 `console.error`、0 `pageerror`、0 HTTP 錯誤、0 hit-test 遮擋）。
- 視覺截圖確認：桌機 `1280×800` 與手機 `390×844` 雙端實拍檢視通過（已修正桌機選中圖層雙框視覺、史萊姆陰影置中偏移與首屏高度比例）。
- 實機待測：iOS Safari（主畫面安裝、觸控繪圖、檔案下載、Canvas 大倍率記憶體）、Android Chrome（安裝與 GIF 匯出）。

## 已知限制與下一步
- **下一步**：由常駐窗口「**GH 發布員**」單線排隊執行建倉（`peterkuo/pixel-sprite-pad`）、推送 `main`、啟用 Pages、線上驗收並投遞 `directory-queue`（`webApps` 公開清單標記 `Beta`）。
- 轉正前待辦：補齊其餘 16 語系編輯器 UI 精翻、通過 5 角色黑盒假人驗貨（Persona QA）、完成 iOS/Android 實機驗收。
- 限制：GIF89a 最大輸出邊長安全限制為 512px（PNG 單幀 2048px、Sprite Sheet 總寬 4096px）以防手機瀏覽器記憶體不足。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T13:10:13.734Z
- **GitHub 儲存庫**：https://github.com/peterkuo/pixel-sprite-pad（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/pixel-sprite-pad/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs pixel-sprite-pad --sync --queue` 投遞至 `webApps` 待合批收錄。

## 2026-12-28 · v002 跨頁儲存增量

- PIXEL-SPRITE-PAD-P0-001 改為在 Web Locks 內比對完整專案及同父修訂。不同版本保留完整衝突副本，可從「匯出與備份」下載 JSON，再匯入還原。副本共用瀏覽器配額，無法安全保存時保留分頁並提示匯出。部署前的舊分頁仍使用原版寫法。
- Chrome 桌機、手機直橫向與單檔驗證原例、反序、同時寫、復原、匯入與新 ID。兩端空白及預填各 10 輪，含清除、延遲事件和第三頁。22 項自動測試、全站 8 道及專案煙霧通過，靜態 0 錯誤 3 警告。
- [測試範圍](../tools/test-profile.json) 另列待實機，依 R227 r2 限本題獨立增量複驗。P1-001、P2-001 原級暫緩，未發布。
