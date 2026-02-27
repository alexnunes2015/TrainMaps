#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEYSTORE_DIR="$ROOT_DIR/android/keystore"
KEYSTORE_PATH="$KEYSTORE_DIR/trainmaps-release.jks"
KEY_ALIAS="${KEY_ALIAS:-trainmaps}"
KEYSTORE_PASSWORD="${KEYSTORE_PASSWORD:-changeit123}"
KEY_PASSWORD="${KEY_PASSWORD:-changeit123}"
KEY_DNAME="${KEY_DNAME:-CN=TrainMaps, OU=Mobile, O=TrainMaps, L=Porto, ST=Porto, C=PT}"

cd "$ROOT_DIR"
source "$ROOT_DIR/scripts/android-java-env.sh"
source "$ROOT_DIR/scripts/android-sdk-env.sh"

if ! command -v keytool >/dev/null 2>&1; then
  echo "Erro: 'keytool' nao encontrado. Instala um JDK (17+)."
  exit 1
fi

if [ ! -d "$ROOT_DIR/android" ]; then
  echo "Pasta android inexistente. A criar plataforma..."
  npx cap add android
fi

mkdir -p "$KEYSTORE_DIR"

if [ ! -f "$KEYSTORE_PATH" ]; then
  echo "A gerar keystore release em $KEYSTORE_PATH"
  keytool -genkeypair \
    -v \
    -keystore "$KEYSTORE_PATH" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass "$KEYSTORE_PASSWORD" \
    -keypass "$KEY_PASSWORD" \
    -dname "$KEY_DNAME"
else
  echo "Keystore ja existe: $KEYSTORE_PATH"
fi

cat > "$ROOT_DIR/android/keystore.properties" <<EOF
storeFile=keystore/trainmaps-release.jks
storePassword=$KEYSTORE_PASSWORD
keyAlias=$KEY_ALIAS
keyPassword=$KEY_PASSWORD
EOF

echo "keystore.properties atualizado."
echo "Concluido."
