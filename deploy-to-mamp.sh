#!/usr/bin/env bash
# Копирует сайт в документ‑рут MAMP (папка severny-tral).
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="${1:-/Applications/MAMP/htdocs/severny-tral}"
mkdir -p "$DEST"
cp -R "$SRC"/* "$DEST"/
echo "Скопировано в: $DEST"
echo "Дальше: MAMP → Start, phpMyAdmin → импорт database/schema.sql, откройте http://localhost:8888/severny-tral/"
