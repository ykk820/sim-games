# 隨機模擬遊戲

純前端的多人模擬遊戲。同一個種子加同一串操作，在誰的瀏覽器上跑都是同一個結果，所以不用伺服器。

目前能玩：

- **演化對戰**：單人、參賽碼、比賽頁、比賽連結、行為規則積木、六張地圖、神之手（開打後可以介入）、闖關
- **謠言遊戲**：自己打謠言、同機傳手機、電腦玩家、回合之間加碼／闢謠／換主題、稱號、回放連結
- **生態缸推理**：4–8 人同機傳手機、目擊、研究員（6 人以上）、回放連結
- **情侶生態缸**：兩個人用連結輪流養同一個缸，跟著真實時間走，可以取名、有墓碑、里程碑、起霧和相簿
- **沙盒缸**：沒有規則，自由放動植物、毒草、落雷，調世界規則，有六個小挑戰，缸子可以用連結分享

```bash
npm install
npm run dev       # 開發
npm test          # 測試（含固定種子的快照）
npm run balance   # 跑隨機比賽看平衡，例如 npm run balance -- 100 plantRate=5
```

- `npm run balance:run`：闖關每一關的自動勝率，後面加 `maps` 會多跑各地圖，例如 `npm run balance:run -- 16 maps`
- `npm run balance:rumor`：謠言遊戲的平衡測試
- `npm run balance:eco`、`npm run balance:mystery`：缸子穩不穩、破壞者夠不夠力
- `npm run balance:couple`：情侶生態缸，不同照顧方式的指數變化，例如 `npm run balance:couple -- 8 30`
- `src/sim/eco/`：生態缸世界引擎，推理遊戲、情侶生態缸和沙盒缸共用
- `src/sim/`：亂數工具和各遊戲的模擬（`initState`、`step`、`score`）
- `src/share/`：分享碼壓縮、合併紀錄、localStorage
- `#/debug`：演化對戰的隱藏除錯頁，可以即時拉參數

## 改模擬時要注意

- 模擬裡不能用 `Math.random()`，也不能用 `Math.sin`、`Math.pow` 這類函式，不同瀏覽器的結果可能差一點點。
- 規則或數值一改，就把那款遊戲的版本號（`SIM_VERSION`、`RUMOR_VERSION`、`MYSTERY_VERSION`、`COUPLE_VERSION`）加 1，舊連結才會提示版本不同。
- `src/sim/eco/` 一改，`MYSTERY_VERSION` 和 `COUPLE_VERSION` 都要加 1。情侶生態缸加版本號後，養到一半的缸會打不開。

## 部署

推到 GitHub 公開 repo 的 `main`，在 Settings → Pages 把 Source 設成 GitHub Actions。
`sim-games` 要放在 repo 的最上層，`.github/workflows` 才會生效。

標題字體是 [jf open 粉圓](https://github.com/justfont/open-huninn-font)（SIL OFL 1.1），由 `@fontsource/huninn` 提供。
- 神之手記在比賽連結裡（哪個 tick、哪一招、哪裡），地圖存編號。`MAPS` 和 `POWERS` 只能往後加，不能改順序；改它們的數值也算改規則。
