#!/usr/bin/env bash
set -euo pipefail

TYPE="${1:-apk}" # apk|aab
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

if [ ! -f "$ROOT_DIR/android/keystore.properties" ]; then
  echo "Falta android/keystore.properties. Corre antes:"
  echo "npm run android:setup-signing"
  exit 1
fi

cd "$ROOT_DIR/android"

if [ "$TYPE" = "aab" ]; then
  ./gradlew bundleRelease
  echo
  echo "AAB release:"
  echo "$ROOT_DIR/android/app/build/outputs/bundle/release/app-release.aab"
else
  ./gradlew assembleRelease
  echo
  echo "APK release:"
  echo "$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
fi
