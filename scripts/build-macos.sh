#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Build the macOS app on macOS."
  exit 1
fi

python -m pip install -r requirements-desktop.txt
(cd frontend && npm ci && npm run build)
python -m PyInstaller --noconfirm --clean --windowed --name Ledger \
  --osx-bundle-identifier com.hardhik.ledger \
  --icon packaging/Ledger.icns \
  --add-data "frontend/dist:frontend/dist" \
  --collect-all webview \
  --hidden-import uvicorn.logging \
  --hidden-import uvicorn.loops.auto \
  --hidden-import uvicorn.protocols.http.auto \
  --hidden-import uvicorn.protocols.websockets.auto \
  desktop.py
echo "Built dist/Ledger.app"
