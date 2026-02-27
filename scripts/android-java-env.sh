#!/usr/bin/env bash
set -euo pipefail

pick_jdk_home() {
  local candidates=(
    "/usr/lib/jvm/java-17-openjdk-amd64"
    "/usr/lib/jvm/java-21-openjdk-amd64"
    "${JAVA_HOME:-}"
  )

  for home in "${candidates[@]}"; do
    if [ -n "$home" ] && [ -x "$home/bin/javac" ] && [ -x "$home/bin/java" ]; then
      echo "$home"
      return 0
    fi
  done
  return 1
}

if ! JDK_HOME="$(pick_jdk_home)"; then
  echo "Erro: nao foi encontrado um JDK com javac."
  echo "Instala: sudo apt install openjdk-17-jdk"
  exit 1
fi

export JAVA_HOME="$JDK_HOME"
export PATH="$JAVA_HOME/bin:$PATH"

echo "JAVA_HOME=$JAVA_HOME"
