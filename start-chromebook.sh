#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

if command -v node >/dev/null 2>&1; then
  exec node server.js
elif command -v python3 >/dev/null 2>&1; then
  echo "Starte SID64 Studio auf http://localhost:6464 (Python Fallback)..."
  exec python3 -m http.server 6464 --bind 127.0.0.1
else
  echo "Kein Node.js oder Python3 gefunden. Du kannst index.html auch direkt in Chrome öffnen!"
  exit 1
fi
