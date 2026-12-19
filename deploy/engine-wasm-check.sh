#!/usr/bin/env bash
# (T1169 3) THE WEB'S DATABASE ENGINE, CHECKED BEFORE ANY UPLOAD. The web app refuses a sql.js wasm whose sha256 is not
# the one it was built with (app/packages/data/src/release/drivers/engineWasm.ts), so uploading any other wasm would
# break every web tap. deploy/staging/upload.sh and deploy/prod/upload.sh run this before anything is sent. Run from the
# repo root.
set -euo pipefail
SRC=app/packages/data/src/release/drivers/engineWasm.ts
WASM=app/node_modules/sql.js/dist/sql-wasm-browser.wasm
WANT=$(sed -n 's/^  sha256: "\([0-9a-f]\{64\}\)",$/\1/p' "$SRC")
[[ -n $WANT ]] || { echo "engine check: no sha256 line in $SRC; stopped" >&2; exit 1; }
[[ -f $WASM ]] || { echo "engine check: $WASM is missing (pnpm install in app/); stopped" >&2; exit 1; }
GOT=$(shasum -a 256 "$WASM" | cut -d' ' -f1)
[[ $GOT == "$WANT" ]] || { echo "engine check: $WASM is sha256 $GOT, $SRC says $WANT; a sql.js update names its new wasm there (and the web app ships with it); stopped" >&2; exit 1; }
echo "engine check: $WASM is the web app's engine (${GOT:0:12}…)"
