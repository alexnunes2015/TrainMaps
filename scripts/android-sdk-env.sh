#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT_DIR/android"

pick_sdk_dir() {
  local candidates=(
    "${ANDROID_HOME:-}"
    "${ANDROID_SDK_ROOT:-}"
    "$HOME/Android/Sdk"
    "/usr/lib/android-sdk"
    "/opt/android-sdk"
  )

  for dir in "${candidates[@]}"; do
    if [ -z "$dir" ] || [ ! -d "$dir" ]; then
      continue
    fi
    if [ -d "$dir/platform-tools" ] || [ -d "$dir/cmdline-tools" ] || [ -x "$dir/tools/bin/sdkmanager" ]; then
      echo "$dir"
      return 0
    fi
  done
  return 1
}

if ! SDK_DIR="$(pick_sdk_dir)"; then
  echo "Erro: Android SDK nao encontrado."
  echo "Define ANDROID_HOME/ANDROID_SDK_ROOT ou instala o SDK em ~/Android/Sdk."
  exit 1
fi

export ANDROID_HOME="$SDK_DIR"
export ANDROID_SDK_ROOT="$SDK_DIR"
export PATH="$ANDROID_HOME/platform-tools:$PATH"

mkdir -p "$ANDROID_DIR"
cat > "$ANDROID_DIR/local.properties" <<EOF
sdk.dir=$SDK_DIR
EOF

echo "ANDROID_HOME=$ANDROID_HOME"
echo "local.properties atualizado em android/local.properties"
