#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT_PATH="$SCRIPT_DIR/audio-store.js"

if [[ ! -f "$SCRIPT_PATH" ]]; then
  echo "Файл не найден: $SCRIPT_PATH" >&2
  exit 1
fi

if command -v node >/dev/null 2>&1; then
  exec node "$SCRIPT_PATH"
elif command -v nodejs >/dev/null 2>&1; then
  exec nodejs "$SCRIPT_PATH"
else
  echo "Node.js не найден в PATH. Установите Node.js и попробуйте снова." >&2
  exit 1
fi
