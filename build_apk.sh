#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
export PATH="$ANDROID_HOME/platform-tools:$PATH"

echo "🔄 [1/3] 同步 docs/ 靜態資源到 Capacitor Android 專案..."
npx cap sync android

echo "🏗️ [2/3] 編譯 Android Debug APK..."
(cd android && ./gradlew assembleDebug)

APK_PATH="$PROJECT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
if [[ ! -f "$APK_PATH" ]]; then
  echo "❌ 找不到編譯後的 APK：$APK_PATH"
  exit 1
fi

echo "✅ APK 編譯完成：$APK_PATH"

echo "📱 [3/3] 檢查是否有 Android 手機透過 ADB 連線..."
if command -v adb >/dev/null 2>&1; then
  DEVICES=$(adb devices | awk 'NR>1 && $2=="device" {print $1}')
  if [[ -n "$DEVICES" ]]; then
    echo "📲 偵測到已連線裝置：$DEVICES，正在自動安裝更新..."
    adb install -r "$APK_PATH"
    echo "🎉 已成功安裝 CREM Go! APK 至手機！"
  else
    echo "ℹ️ 目前未偵測到已連線的 Android 裝置，請直接將 $APK_PATH 傳至手機安裝。"
  fi
else
  echo "ℹ️ 找不到 adb 指令（路徑：$ANDROID_HOME/platform-tools），略過自動安裝。"
fi
