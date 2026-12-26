# pixel-sprite-pad

Pixel Art Pad — a pure static offline pixel art & sprite animation editor (`v001 · Beta`).

- 遵循 [webApp 工作區規範](../AGENTS.md) 與 [webapp-kit 共用規範](../webapp-kit/AGENTS.md)。
- 專案類型：(C) 通用工具（全球皆可使用，不標記硬地區限定 `data-region`）。
- 語系政策：保留 `webapp-kit` 完整 18 語系基礎殼層與 `tools/directory-names.json` 18 語系名稱；`v001 · Beta` 期間提供完整繁體中文（`zh-TW`）與英文（`en`）編輯器介面，其餘語系自動回退英文並支援阿拉伯文（`ar`）RTL 排版。
- **Beta 發表標記**：頁面頂部顯示低調的純文字 `v001 · Beta by TaiOne`（`version.js` 嚴格保持 `const RELEASE = 'v001';`）。未來轉正式版前須依規範通過 5 角色黑盒假人驗貨（Persona QA）並補齊全 18 語系精翻。
- **分享動機歸類（R053）**：屬創作成果型工具，於「匯出與備份」面板內提供分享作品摘要與 PNG 附件（支援 `navigator.share` 優先、剪貼簿降級）。
- **無外部執行期依賴**：零 CDN、零 WASM、零 COOP/COEP 需求。GIF 動畫由自寫零依賴 `gif.js`（GIF89a + LZW + 透明色 + `NETSCAPE2.0` 循環）產生。
- **離線單檔**：`offline.html` 由 `tools/offline.mjs` 建置，保留 R042 `otherAppsLink` 與統一意見箱 `#feedback` 連結白名單，其餘外部連結一律禁止。
- **統計**：僅在正式站 `https://peterkuo.github.io/pixel-sprite-pad/` 連線且前景可見時，透過 `https://taione.goatcounter.com/count` 送出一次固定路徑瀏覽計數。
- **本地驗證指令**：
  - `node tools/icons.mjs`（重建自製像素精靈 App 圖示）
  - `node tools/prepare-preview.mjs`（準備預覽版號與離線單檔）
  - `node --test tools/verify.mjs`（靜態、多語、GIF、離線檔與快取驗證）
  - `node tools/preview.mjs`（本機預覽伺服器）
