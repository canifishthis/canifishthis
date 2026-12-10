#!/bin/bash
# (T1493 step 4, D1/D2) THE PR'S PHONE LOOK: build this checkout's Mapbox APK (or, JS-only, swap the bundle of an earlier full
# build), install it on the test-bed emulator, walk one fixed scenario (scenarios/phone-shot.mjs: map, a spot, a water), take
# pictures + a short video, put them on STAGING R2 and in one PR comment; fail on a native crash in logcat.
# Spec: tickets/T1493-files/spec-phone-shot.md. `make phone-shot` (lane C) calls this.
#
#   app/tools/testbed/phone-shot.sh [--pr N] [--full | --js-only] [--no-comment] [--no-upload] [--out DIR]
#
#   --pr N         the PR to comment on (default: the current branch's open PR; none found = no comment)
#   --full         the Gradle build (session.sh --build), ~10 min; the APK is kept as the base for later JS-only runs
#   --js-only      only the JS path: refused (exit 3) when the base build is missing or a native path changed
#   (neither)      automatic: JS-only when the base APK exists and every change since it is JS, else full
#   --no-comment / --no-upload   leave the PR and/or staging R2 alone (the comment text is still written to <out>/run/publish/)
#   PHONE_SHOT_SLOT=b   the second emulator (n1_pixel_b, port 5584, heavy slot 4: a fresh install, a new Mapbox user)
#   PHONE_SHOT_BASE_DIR the kept base APK + stamp (default ~/.cache/canifishthis/phone-shot-base)
# The device job runs under scripts/heavy.sh (it queues for a slot); the Mapbox token is never printed.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
OUTAPK="$HERE/out/app-testbed-mapbox.apk"
BASE_DIR=${PHONE_SHOT_BASE_DIR:-$HOME/.cache/canifishthis/phone-shot-base}
log() { echo "[phone-shot $(date +%T)] $*"; }

if [[ ${1:-} == --inner ]]; then
  # inside the heavy job: the APK (JS-only or full), then the device batch
  shift; MODE=$1; OUT=$2; shift 2
  [[ -n ${HEAVY_PRECHECK:-} ]] && exit 0
  t0=$(date +%s); BUILT=full
  if [[ $MODE != full && -f $BASE_DIR/app-testbed-mapbox.apk ]]; then
    node "$HERE/lib/js-repack.mjs" "$BASE_DIR/app-testbed-mapbox.apk" "$OUTAPK"; rc=$?
    if (( rc == 0 )); then BUILT=js-only
    elif [[ $MODE == js-only ]]; then log "--js-only refused (js-repack exit $rc)"; exit 3; fi
  elif [[ $MODE == js-only ]]; then log "--js-only: no base build in $BASE_DIR (run once with --full)"; exit 3; fi
  BUILD=(); [[ $BUILT == full ]] && BUILD=(--build)
  echo "$BUILT" >"$OUT/mode"; echo $(( $(date +%s) - t0 )) >"$OUT/repack-s"
  bash "$HERE/session.sh" ${BUILD[@]+"${BUILD[@]}"} -- node "$HERE/run.mjs" phone-shot --no-r2 --out "$OUT/run" 2>&1 | tee "$OUT/session.log"; rc=${PIPESTATUS[0]}
  # a full build is the base for the next JS-only run (the stamp beside it names its commit)
  if [[ $BUILT == full && -f $OUTAPK && -f $OUTAPK.stamp.json ]]; then
    mkdir -p "$BASE_DIR" && cp "$OUTAPK" "$BASE_DIR/app-testbed-mapbox.apk" && cp "$OUTAPK.stamp.json" "$BASE_DIR/app-testbed-mapbox.apk.stamp.json"
  fi
  exit $rc
fi

MODE=auto; PR=; OUT=; COMMENT=(); 
while (( $# )); do
  case $1 in
    --pr) PR=$2; shift ;;
    --full) MODE=full ;;
    --js-only) MODE=js-only ;;
    --no-comment|--no-upload) COMMENT+=("$1") ;;
    --out) OUT=$2; shift ;;
    -h|--help) sed -n 2,19p "$0"; exit 0 ;;
    *) echo "phone-shot.sh: unknown $1 (see --help)" >&2; exit 2 ;;
  esac; shift
done
cd "$ROOT" || exit 1
SHA=$(git rev-parse HEAD)
[[ -n $PR ]] || PR=$(gh pr view --json number -q .number 2>/dev/null || true)
if [[ -z $PR ]]; then log "no PR for this branch: no comment (pass --pr N)"; COMMENT+=(--no-comment); fi
[[ -n $OUT ]] || OUT="$HERE/out/phone-shot/${SHA:0:7}-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"
SLOT=()
if [[ ${PHONE_SHOT_SLOT:-} == b ]]; then SLOT=(env TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 "HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock"); fi
T0=$(date +%s)
log "commit ${SHA:0:7}, mode $MODE, out $OUT"
${SLOT[@]+"${SLOT[@]}"} "$ROOT/scripts/heavy.sh" phone-shot 30 -- bash "$HERE/phone-shot.sh" --inner "$MODE" "$OUT"
RC=$?
T1=$(date +%s)
log "device job rc=$RC in $(( T1 - T0 )) s"
if [[ ! -f $OUT/run/report.json ]]; then log "no report: nothing to publish"; exit $(( RC == 0 ? 1 : RC )); fi
BUILT=$(cat "$OUT/mode" 2>/dev/null || echo full)
# the build's own seconds: Gradle's line in the session log when it ran, else the JS repack's seconds
G=$(sed -n 's/.*APK built in \([0-9][0-9]*\) s.*/\1/p' "$OUT/session.log" 2>/dev/null | tail -1)
BMS=$(( ${G:-$(cat "$OUT/repack-s" 2>/dev/null || echo 0)} * 1000 ))
node "$HERE/phone-shot-publish.mjs" --dir "$OUT/run" --sha "$SHA" ${PR:+--pr "$PR"} --mode "$BUILT" --build-ms "$BMS" ${COMMENT[@]+"${COMMENT[@]}"}
PRC=$?
log "total $(( $(date +%s) - T0 )) s (mode $BUILT)"
(( RC != 0 )) && exit $RC
exit $PRC
