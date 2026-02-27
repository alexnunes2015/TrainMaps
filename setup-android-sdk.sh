#!/usr/bin/env bash
set -euo pipefail

if [ "${EUID:-$(id -u)}" -ne 0 ]; then
  echo "Executa com sudo: sudo bash setup-android-sdk.sh"
  exit 1
fi

SDK_ROOT="/usr/lib/android-sdk"
CMDLINE_ZIP_URL="https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"
TMP_WORKDIR="$(mktemp -d /tmp/trainmaps-sdk-XXXXXX)"
TMP_ZIP="$TMP_WORKDIR/cmdline-tools.zip"
TMP_EXTRACT="$TMP_WORKDIR/extract"

cleanup() {
  rm -rf "$TMP_WORKDIR"
}
trap cleanup EXIT

echo "[1/6] Instalar dependencias base..."
apt update
apt install -y wget unzip android-sdk android-sdk-platform-tools android-sdk-build-tools

echo "[2/6] Preparar estrutura do Android SDK..."
mkdir -p "$SDK_ROOT/cmdline-tools"

echo "[3/6] Transferir Android command-line tools..."
wget -q "$CMDLINE_ZIP_URL" -O "$TMP_ZIP"
mkdir -p "$TMP_EXTRACT"
unzip -q -o "$TMP_ZIP" -d "$TMP_EXTRACT"

if [ -d "$SDK_ROOT/cmdline-tools/latest" ]; then
  rm -rf "$SDK_ROOT/cmdline-tools/latest"
fi
mv "$TMP_EXTRACT/cmdline-tools" "$SDK_ROOT/cmdline-tools/latest"

echo "[4/6] Export temporario de variaveis..."
export ANDROID_HOME="$SDK_ROOT"
export ANDROID_SDK_ROOT="$SDK_ROOT"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

if ! command -v sdkmanager >/dev/null 2>&1; then
  echo "Erro: sdkmanager nao encontrado apos instalacao."
  exit 1
fi

echo "[5/6] Aceitar licencas Android SDK..."
yes | sdkmanager --sdk_root="$SDK_ROOT" --licenses >/dev/null

echo "[6/6] Instalar componentes exigidos pelo build..."
sdkmanager --sdk_root="$SDK_ROOT" \
  "platform-tools" \
  "build-tools;34.0.0" \
  "platforms;android-35"

cat <<'EOF'

Concluido.
No teu terminal normal (sem sudo), executa:

export ANDROID_HOME=/usr/lib/android-sdk
export ANDROID_SDK_ROOT=/usr/lib/android-sdk
export PATH=$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH

npm run android:apk:debug
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
EOF
