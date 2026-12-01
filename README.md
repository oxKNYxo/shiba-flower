# 柴日花室｜草莓花束線上訂購

顧客用手機或電腦打開網址就能下單，不用下載 App、不用註冊。店家後台與訂購網頁即時同步。

- 訂購網頁：https://shiba-flower.a-hey.com/
- 店家後台：https://shiba-flower.a-hey.com/admin.html
- 備用網址：https://shiba-flower.pages.dev/

## 架構

| 部分 | 服務 | 說明 |
|---|---|---|
| 網頁 | Cloudflare Pages | 靜態檔案，無建置步驟；推到 `master` 自動部署 |
| 資料庫 | Firebase Firestore | 商品、訂單、優惠代碼、照片 |
| 後台登入 | Firebase Authentication | 電子郵件／密碼 |
| 安全 | `firestore.rules` | 權限控管，並重新驗算價格、折扣、運費與總額 |

全部使用免費方案，不需綁信用卡。

## 檔案

| 檔案 | 用途 |
|---|---|
| `index.html` | 顧客訂購網頁：選款 → 優惠代碼 → 訂購人與收件資料 → 到貨日、冷藏 → 送出；顯示匯款帳號、回報匯款、查詢訂單 |
| `admin.html` | 店家後台：儀表板、訂單、優惠代碼、商品與設定、帳號 |
| `js/core.js` | 共用程式：Firebase 連線、計價與優惠規則、插圖 |
| `css/style.css` | 共用樣式 |
| `firebase-config.js` | Firebase 網頁設定值（不是密碼，可公開） |
| `firestore.rules` | 資料庫安全規則 |
| `_headers` | Cloudflare Pages 回應標頭（安全、快取、後台不被搜尋引擎收錄） |
| `functions/img/[id].js` | Cloudflare 照片快取：`/img/<照片編號>` 第一次從 Firestore 讀取，之後由 Cloudflare 暫存提供 |

---

## 一、設定 Firebase

### 1. 建立專案
1. 打開 https://console.firebase.google.com ，用 Google 帳號登入。
2. 「建立專案」，名稱輸入 `shiba-flower`；Google Analytics 可關閉。

### 2. 取得網頁設定值
1. 專案首頁按 **`</>`（網頁）** 圖示，暱稱輸入 `shiba-flower`，不勾 Firebase Hosting，按「註冊應用程式」。
2. 把畫面上 `firebaseConfig` 的六個值（apiKey、authDomain、projectId、storageBucket、messagingSenderId、appId）貼進 `firebase-config.js` 對應的引號中。

### 3. 建立資料庫
1. 左側「Firestore Database」→「建立資料庫」。
2. 位置選 `asia-east1 (Taiwan)`，選「以正式版模式啟動」。
3. 到「規則」分頁，刪掉原本內容，貼上 `firestore.rules` 全文，按「發布」。

### 4. 開啟後台登入
1. 左側「Authentication」→「開始使用」→ 登入方式選「電子郵件/密碼」並啟用。
2. 「使用者」→「新增使用者」，建立老闆的信箱與密碼，複製該使用者的 **UID**。
3. 「設定」→「授權網域」→ 新增 `shiba-flower.a-hey.com` 與 `shiba-flower.pages.dev`。

### 5. 設定老闆帳號
1. Firestore →「資料」→「開始集合」，集合 ID 輸入 `admins`。
2. 文件 ID 貼上老闆的 UID，新增兩個 string 欄位：`role` = `owner`、`name` = 你的名字。

---

## 二、部署到 Cloudflare Pages

1. 推上 GitHub：
   ```
   git add .
   git commit -m "填入 Firebase 設定"
   git push
   ```
2. 登入 https://dash.cloudflare.com →「Workers & Pages」→「建立」→「Pages」→「連線至 Git」，選 `oxKNYxo/shiba-flower`。
3. 設定：

   | 項目 | 值 |
   |---|---|
   | 專案名稱 | `shiba-flower` |
   | 正式分支 | `master` |
   | 架構預設 | None |
   | 建置命令 | （留空） |
   | 建置輸出目錄 | `/` |

4. 按「儲存並部署」，約 1 分鐘後上線。之後每次 push 到 `master` 都會自動部署；推到其他分支會產生預覽網址，不影響正式站。
5. 專案 →「自訂網域」→ 新增 `shiba-flower.a-hey.com`（`a-hey.com` 在同一個 Cloudflare 帳號，DNS 的 CNAME 會自動建立）。

---

## 三、第一次使用後台

1. 打開 `/admin.html`，用老闆帳號登入。
2. 「商品與設定」：確認商品名稱、價格、說明，上傳並裁切照片，需要控管數量的款式填庫存，填寫匯款帳號，按「**儲存所有設定**」。**存檔後顧客才能下單。**
3. 「優惠代碼」：建立 KOL 代碼（折扣金額或百分比、使用期間、總次數、每人次數）。
4. 用手機下一筆測試訂單，確認後台即時出現，再把測試單取消。

### 加入營業人員
1. Firebase「Authentication」新增店員帳號。
2. 店員登入後台會看到「還沒有後台權限」與一串使用者 ID，請他提供給你。
3. 老闆在後台「帳號」貼上 ID、填名稱、角色選「營業人員」→「加入」。

營業人員可看儀表板與處理訂單（確認入帳、出貨、取消）；不能改商品、價格、匯款帳號與優惠代碼。

---

## 日常營運

- **新訂單**：後台「訂單」即時出現，狀態為「待匯款」。
- **對帳**：顧客回報匯款後顯示「待對帳」，核對網銀入帳後按「確認已入帳」。
- **出貨**：填寫物流單號後標記「已出貨」。
- **逾期未匯款**：按「取消逾期未匯款」一次取消，庫存與優惠代碼名額自動歸還。
- **報表**：訂單頁篩選後按「匯出 CSV」。

## 資料存放位置（Firestore）

| 位置 | 內容 |
|---|---|
| `products/<商品ID>` | 商品：名稱、價格、說明、顆數、上架狀態、照片編號、排序（`sort`） |
| `config/shop` | 商店設定：運費、匯款帳號、到貨日規則；`prices` 價目表由商品自動產生，供安全規則驗算金額 |
| `stock/<商品ID>` | 有控管數量的商品庫存 |
| `images/<商品ID>_<crop或orig>_<日期>_<亂碼>` | 商品照片；欄位 `productName`、`kind`（裁切後／原圖）、`fileName`、`sizeKB` 可辨識是哪張 |
| `coupons/<代碼>` | 優惠代碼 |
| `orders/<亂碼>` | 訂單 |
| `admins/<使用者 UID>` | 後台人員與角色 |

照片換掉、改回插圖或刪除商品後，按「儲存所有設定」時會自動刪掉不再使用的舊照片。

## 常見問題

**顧客會看到別人的訂單嗎？**
不會。每筆訂單網址含 24 碼亂碼，只有下單者知道；找回訂單需同時輸入訂單編號與手機。

**價格會被竄改嗎？**
不會。`firestore.rules` 會重新驗算金額，對不上就拒絕寫入。

**修改了 `firestore.rules`？**
推上 GitHub 不會自動生效，要到 Firebase 主控台「規則」分頁貼上並發布。

**要換網域？**
Cloudflare Pages 專案 →「自訂網域」新增，再到 Firebase「授權網域」加上同一個網域。
