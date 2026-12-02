#!/bin/bash
# (T1367 part 2) The commands the release gate runs INSIDE one test-bed session (session.sh gives it the emulator and the APK):
# the scenarios, the explore tour, the device's log kept, then the crash scenario last (it ends the app on purpose, so the log
# is taken before it). Exit status is the run's own; the verdict is release-gate.mjs's, read by scripts/release-gate.sh.
#   GATE_DIR=<run folder> bash app/tools/testbed/release-gate-inner.sh
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
: "${GATE_DIR:?GATE_DIR is the run folder}"
mkdir -p "$GATE_DIR"
ADB=(adb ${TESTBED_SERIAL:+-s "$TESTBED_SERIAL"})   # session.sh exports TESTBED_SERIAL; with a second device up a bare adb refuses
"${ADB[@]}" logcat -c || { echo "[release-gate] adb logcat -c failed" >&2; exit 1; }   # the log held from here on is this run's
node "$HERE/run.mjs" install saved-spots spots new-screens --no-r2 --keep-going --out "$GATE_DIR"
rc=$?
export EXPLORE_LOG="$GATE_DIR/explore-log.txt"; : > "$EXPLORE_LOG"
node "$HERE/explore.mjs"; erc=$?
"${ADB[@]}" logcat -d -b all > "$GATE_DIR/device-log.txt" || { echo "[release-gate] adb logcat -d failed" >&2; exit 1; }
cat "$EXPLORE_LOG" >> "$GATE_DIR/device-log.txt"   # what explore kept before each flow cleared the log
node "$HERE/run.mjs" crash --no-r2 --keep-going --out "$GATE_DIR"
crc=$?
echo "[release-gate] run.mjs exit $rc, explore exit $erc, crash exit $crc"
[ "$rc" -eq 0 ] && [ "$erc" -eq 0 ] && [ "$crc" -eq 0 ]
