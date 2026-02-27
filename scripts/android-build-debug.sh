#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
source "$ROOT_DIR/scripts/android-java-env.sh"
source "$ROOT_DIR/scripts/android-sdk-env.sh"
export GRADLE_USER_HOME="$ROOT_DIR/android/.gradle-home"
mkdir -p "$GRADLE_USER_HOME"

npm run build

if [ ! -d "$ROOT_DIR/android" ]; then
  npx cap add android
fi

npx cap sync android

cd "$ROOT_DIR/android"
./gradlew assembleDebug

echo
echo "APK debug:"
echo "$ROOT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
