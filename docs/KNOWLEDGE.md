# pixel-sprite-pad 專案知識庫

## 🎯 願景、憲法與真人原話
- **產品定位**：Top 100 #049「像素畫與動畫精靈編輯器 Pixel Art Pad」（對標 Pixel Studio / Aseprite / Piskel）。
- **80/20 純淨核心**：去除手機版廣告轟炸與圖層／匯出 Pro 鎖定，提供多圖層、調色盤鎖定、對稱繪圖與逐幀預覽，一鍵匯出放大無鋸齒 PNG 或動畫 GIF。
- **紅線**：100% 純前端靜態網頁（零後端、免登入、零廣告、3 秒即開），嚴防 iOS Safari 記憶體坑（無大型模型、無 COOP/COEP FFmpeg.wasm）。

## 💡 給人看的技術真相與決策依據
- **為什麼自寫 GIF89a 而不是 FFmpeg.wasm**：FFmpeg.wasm 需要數十 MB 下載且依賴 COOP/COEP Header，GitHub Pages 靜態托管不友善且手機易 OOM。自寫 LZW + GIF89a（`gif.js`）僅約 200 行零依賴，支援透明色（`disposal=2` 防殘影）與 `NETSCAPE2.0` 無限循環。
- **為什麼匯出解析度設有安全上限**：單幀 PNG 上限 2048px、Sprite Sheet 總寬 4096px、GIF 上限 512px，避免 iOS Safari Canvas 繪圖緩衝區爆記憶體當機。
- **為什麼 `src` 變數命名要避開**：`webapp-kit` 的 `offline.html` 安全掃描正則 `/(?:href|src)\s*=/` 會連 JS 內 `const src = ...` 一起擋下，統一改名 `srcData`/`srcLayer`/`srcFrame` 可維持最嚴格安全掃描不放寬。

## ⭐ 核心決策與踩坑解法
- **Beta 雙語策略**：保留 `webapp-kit` 18 語基礎殼層與 `tools/directory-names.json` 18 語名稱，編輯器專屬 UI 先精翻 `en` / `zh-TW`，其餘語系回退英文，待轉正時一次補齊全 18 語與 Persona QA。
- **R053 分享歸類**：創作成果型工具，分享按鈕放於「匯出與備份」面板內（附作品摘要與 PNG 附件）。
- **離線與歷史白名單**：`tools/history.mjs` 與 `tools/verify.mjs` 額外放行精確 `otherAppsLink`（`https://peterkuo.github.io/webApps/`），保留 R042 與 `#feedback` 兩條合法文字連結。

## 📥 近期收件區
- 2026-12-26：完成 `v001 · Beta` 本機建置與驗收，待 GH 發布員單線建倉、啟用 Pages 與投遞 `directory-queue`。
## 領域與參考關係

畫格、圖層和各像素平面必須一起保存。舊頁與目前版本內容不同時保留完整 JSON 副本，不按陣列位置拼接。重開或匯入後新增 ID 需避開現有畫格及圖層。

```knowledge-links
{
  "app":"pixel-sprite-pad",
  "domain":"影像／畫布",
  "secondary":["逐格動畫與本機儲存"],
  "families":["KNOWLEDGE-IMAGE-CANVAS"],
  "links":[{"source":"list-match","version":"v004","type":"reference","align":"同父修訂碰撞偵測與鎖內等待跨頁通知","triggers":["storage","R204"],"differences":[]}]
}
```
