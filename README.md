# 🗻 CREM Go!｜日本富士山親子自駕跨裝置旅遊應用程式

**一碼雙端架構**：同一套純前端零建置網頁（位於 `docs/`），可直接透過 **GitHub Pages** 供 iPhone 以全螢幕 PWA 使用，同時透過 **Capacitor** 打包成 Android APK 安裝於 **Samsung Galaxy Z Fold 8**（展開自動切換雙欄並排佈局），並支援 **Firebase Firestore 免註冊即時同步** 與 **離線優先快取**。

---

## 📁 專案結構

```text
travel_apk/
├── package.json              # Capacitor 腳本與相依設定
├── capacitor.config.json     # appName: "CREM Go!", appId: "com.crem.go", webDir: "docs"
└── docs/                     # GitHub Pages 發佈根目錄 & Capacitor webDir
    ├── index.html            # 主介面、PWA / iOS Meta 與 ./icon.png 圖示
    ├── style.css             # 奶油米白視覺風格 + iPhone / Fold 8 雙裝置響應式樣式
    ├── app.js                # 五大分頁、全域 SOS、智慧行李連動與表單互動
    ├── data.js               # 統一 JSON Schema (LWW 合併) + 富士山 5天4夜示範資料
    ├── weather.js            # Open-Meteo 免金鑰即時 7 天天氣、露臉機率與穿衣建議
    ├── sync.js               # 獨立 Firebase Firestore 免註冊同步模組與 JSON 備援
    ├── manifest.json         # PWA Manifest（指向 ./icon.png）
    ├── sw.js                 # Offline-First Service Worker（快取 ./icon.png 與 App Shell）
    └── icon.png              # 自訂 App 圖示
```

---

## 🚀 一、部署到 GitHub Pages（iPhone 全螢幕 PWA）

1. 在 GitHub 建立新 Repository（例如 `crem-go-fuji`），並推送本專案：
   ```bash
   git init
   git add .
   git commit -m "Initial CREM Go! Fuji family self-drive app"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/<你的Repo>.git
   git push -u origin main
   ```
2. 進入 GitHub Repository 的 **Settings → Pages**：
   - **Source** 選擇 `Deploy from a branch`
   - **Branch** 選擇 `main`，資料夾選擇 **`/docs`**，點擊 **Save**。
3. 等待約 1–2 分鐘取得網址 `https://<你的帳號>.github.io/<你的Repo>/`。
4. **iPhone 加入主畫面**：
   - 用 iPhone **Safari** 開啟該網址
   - 點底部中間「分享」按鈕 → **加入主畫面** → 名稱自動帶入 `CREM Go!` 與自訂 `icon.png` 圖示，即可以全螢幕 PWA 執行！

---

## ☁️ 二、設定免費 Firebase Firestore 雙端即時同步

> 本專案**不在程式碼寫死金鑰**；未設定時預設以「純本機離線優先模式」運作。設定完成後，iPhone 與 Fold 8 編輯會即時自動合併（Last-Write-Wins）。

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立免費方案（Spark Plan）專案。
2. 點選左側 **Build → Firestore Database → Create database**：
   - 位置選 `asia-northeast1`（東京）或 `asia-east1`（台灣）
   - 在 **Rules（規則）** 分頁設定僅允許存取 `cremgo_rooms` 集合：
     ```js
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /cremgo_rooms/{roomHash} {
           allow read, write: if true;
         }
       }
     }
     ```
     *(由於房間 ID 是由「家庭房間代號 + 通關碼」經 SHA-256 雜湊產生，請設定不易被猜中的通關碼)*
3. 回到 **Project Settings（專案設定）→ Your apps → 新增 Web App (`</>`)**，複製 `firebaseConfig` 物件。
4. 在 **iPhone PWA** 與 **Fold 8 APK** 右上角點擊 **⚙️ 設定**：
   - 貼上同一份 `firebaseConfig`
   - 輸入同一組 **家庭房間代號（Room ID）** 與 **簡易通關碼（Passcode）**
   - 點擊 **「🔗 儲存並啟動即時同步」**，上方燈號變為綠色「已同步」即完成雙端即時連動！

---

## 📱 三、使用 Capacitor 打包 Android APK（Galaxy Z Fold 8）並套用 `icon.png`

### 前置需求
- Node.js 18+
- Android Studio（含 Android SDK 與 JDK 17）

### 步驟 1：安裝相依與建立 Android 專案
```bash
npm install
npx cap add android
```

### 步驟 2：將 `docs/icon.png` 套用為 Android APK 桌面圖示

#### 方法 A（推薦）：使用官方 `@capacitor/assets` 自動產生所有解析度圖示
```bash
# 1. 建立 assets 資料夾並放入您的 icon.png（建議 1024x1024 或 512x512 PNG）
mkdir -p assets
cp docs/icon.png assets/icon-only.png
cp docs/icon.png assets/icon-foreground.png
# 建立純奶油米色背景圖（或直接複製同一張圖作為 icon.png）
cp docs/icon.png assets/icon.png

# 2. 執行 @capacitor/assets 一鍵產出 Android 全尺寸 mipmap 與 Adaptive Icon
npx @capacitor/assets generate --android --iconBackgroundColor '#FAF6F0' --iconBackgroundColorDark '#FAF6F0'
```

#### 方法 B：手動替換 Android `mipmap` 圖示
若不想安裝 `@capacitor/assets`，也可直接將 `docs/icon.png` 縮放或覆蓋至以下目錄的 `ic_launcher.png`、`ic_launcher_round.png`、`ic_launcher_foreground.png`：
- `android/app/src/main/res/mipmap-mdpi/`（48×48）
- `android/app/src/main/res/mipmap-hdpi/`（72×72）
- `android/app/src/main/res/mipmap-xhdpi/`（96×96）
- `android/app/src/main/res/mipmap-xxhdpi/`（144×144）
- `android/app/src/main/res/mipmap-xxxhdpi/`（192×192）

### 步驟 3：同步網頁並編譯安裝 APK
```bash
# 每次修改 docs/ 內的網頁後，同步到 Android 專案
npx cap sync android

# 直接編譯除錯版 APK（可直接傳到 Fold 8 安裝）
cd android && ./gradlew assembleDebug
```
編譯完成的 APK 位置：
`android/app/build/outputs/apk/debug/app-debug.apk`

將 `app-debug.apk` 傳至 Samsung Galaxy Z Fold 8 點擊安裝即可！（亦可用 `npx cap open android` 開啟 Android Studio 直接 USB 安裝或簽署 Release APK）。
