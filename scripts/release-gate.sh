#!/bin/bash
# (T1367 part 2) THE RELEASE GATE: before ANY upload to Play (Internal included) the release APK, R8 on, walks saved-spots,
# spots, new-screens, explore and crash on the emulator, `--no-r2` (nothing is written to staging). Any FATAL EXCEPTION, ANR,
# NativeExit, or a failed scenario is a STOP. Prints `release-gate: PASS` or `release-gate: FAIL`; exit 1 on FAIL.
#
#   scripts/release-gate.sh [--reuse-apk]        builds from THIS checkout (so run it on the release branch's HEAD) unless --reuse-apk
#
# Heavy: it goes through scripts/heavy.sh (one lane, the emulator and Gradle). Runbook: docs/runbooks/release.md § 6.
set -u -o pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)
BUILD=--build
[[ ${1:-} == --reuse-apk ]] && BUILD=
STAMP=$(date +%Y-%m-%dT%H-%M-%S)
export GATE_DIR="$ROOT/app/tools/testbed/out/gate/$STAMP"
mkdir -p "$GATE_DIR"
echo "release-gate: run folder $GATE_DIR (commit $(git -C "$ROOT" rev-parse --short=12 HEAD))"
"$HERE/heavy.sh" release-gate 30 -- bash "$ROOT/app/tools/testbed/session.sh" $BUILD --max-min 90 -- bash "$ROOT/app/tools/testbed/release-gate-inner.sh"
heavy_rc=$?
# the verdict is read from the files even when the run failed: a failed run says why
if [[ ! -f "$GATE_DIR/report.json" ]]; then echo "release-gate: FAIL (the run wrote no report; heavy exit $heavy_rc)"; exit 1; fi
node "$ROOT/app/tools/testbed/release-gate.mjs" "$GATE_DIR" || exit 1
[[ $heavy_rc -eq 0 ]] || { echo "release-gate: FAIL (the session exited $heavy_rc although every check passed: read the run's log)"; exit 1; }
