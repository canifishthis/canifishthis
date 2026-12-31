#!/bin/bash
# (T255) ONE TEST-BED BATCH under the heavy lock: boot the emulator, build (or reuse) the test-bed APK, install it, run
# one scenario batch (a capped command), shut down. Run it ONLY through scripts/heavy.sh (the emulator and Gradle are heavy):
#
#   scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh [--build] [--max-min 45] -- <command…>
#
#   --build        rebuild the APK (else reuse app/tools/testbed/out/app-testbed-mapbox.apk when it exists)
#   --max-min N    the command's wall-clock cap (default 45): past it the command is stopped and the session ends
#   --local        (T354/T360) build/run an APK reading THIS machine's data server (`pnpm tiles`, :39217 or TESTBED_LOCAL_PORT)
#                  instead of staging: for a release that is promoted locally but not uploaded (SALMON_NEEDS). (T1445) Read
#                  as the phone's 127.0.0.1, `adb reverse`d to this machine: the release app's network security config
#                  (T1155) allows cleartext only to the loopback, so 10.0.2.2 is refused (TESTBED_LOCAL_HOST names another)
#   --allow-stale "<reason>"  (T534) use a kept APK although its stamp says another commit than HEAD, a dirty tree, or no stamp:
#                  the reason is printed. Without it such an APK is refused BEFORE the heavy lock.
#   --no-r8="<reason>"  (T1003) build with R8 OFF (own APK name, `-nor8`): a comparison build only. Every shipped build has
#                  R8 on (plugins/with-r8.js); build-apk.sh refuses this escape (CANIFISHTHIS_NO_R8) for every build it makes.
#   (T1433) every APK is Mapbox (@rnmapbox/maps; the phone has no other map), named app-testbed-mapbox*.apk as before:
#                  the APK is refused if it carries libmaplibre.so or lacks libmapbox-maps.so; the public token
#                  (app/apps/mobile/mapbox-token.js) is checked before the lock. --engine, --opengl (and --stock-maplibre) are gone.
#   TESTBED_AVD    the emulator (T1433: default the KEPT Mapbox emulator, n1_pixel_mapbox (TESTBED_MAPBOX_AVD), which is
#                  never uninstalled: only `install -r` (lib/mapbox-users.mjs)). Any other AVD (n1_pixel) has the app
#                  uninstalled before each batch: a new Mapbox monthly user each time, logged.
#   --fresh        (T1433) a first open: refused on the kept emulator (a NEW monthly user); any other AVD is fresh anyway
#   --crash-stub   (T242) the APK's crash reports go to http://localhost:39256/crash on the phone, `adb reverse`d to this
#                  machine, where `crash-stub/server.mjs` (the worker's own handler, in memory) takes them: never staging
#   -- <command>   run it with the emulator up (e.g. `node app/tools/testbed/run.mjs feeds offline`), then shut down
#
# BOUNDED, NEVER IDLE (coordinator 2026-10-29): one scenario batch per heavy.sh job; the lock is released between
# batches so the atlas rebuilds and other heavy jobs are never held behind an emulator nobody is using.
#
# Kills only what it started: its own emulator PID, the Gradle daemon it used (`gradlew --stop`). Never pkill.
# Its Gradle daemons live in their own registry (out/gradle-daemons): `gradlew --stop` stops every daemon of a registry, so
# another job's stop never ends this build, and this one's never ends another's (two Android jobs under heavy.sh's pool).
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../.." && pwd)
OUT="$HERE/out"; mkdir -p "$OUT"
GRADLE_OWN=(-Dorg.gradle.daemon.registry.base="$OUT/gradle-daemons")   # this job's daemons only (above)
AVD=${TESTBED_AVD:-n1_pixel_mapbox}
FRESH=0; BUILD=0; MAX_MIN=45; CMD=(); ENV=staging; STUB=; ALLOW_STALE=; STUB_PORT=${TESTBED_STUB_PORT:-39256}
NO_R8=${CANIFISHTHIS_NO_R8:-}   # (T1003) set in the environment it is the flag: the APK name says so either way
while (( $# )); do
  case $1 in
    --build) BUILD=1 ;;
    --fresh) FRESH=1 ;;
    --crash-stub) STUB=1 ;;
    --local) ENV=local ;;
    --engine|--engine=*|--opengl)
      echo "session.sh: $1 was removed (T1433): every test-bed APK is Mapbox, the phone's only map" >&2; exit 2 ;;
    --allow-stale) ALLOW_STALE=${2:-}; shift; [[ -n ${ALLOW_STALE// /} ]] || { echo "session.sh: --allow-stale needs a reason" >&2; exit 2; } ;;
    --no-r8) echo 'session.sh: --no-r8 needs a reason: --no-r8="<why R8 off>"' >&2; exit 2 ;;
    --no-r8=*) NO_R8=${1#--no-r8=}; [[ -n ${NO_R8// /} ]] || { echo "session.sh: --no-r8= needs a reason" >&2; exit 2; } ;;
    --max-min) MAX_MIN=$2; shift ;;
    --) shift; CMD=("$@"); break ;;
    *) echo "session.sh: unknown $1" >&2; exit 2 ;;
  esac; shift
done
# (T1433) one APK family, Mapbox: the `-mapbox` name the Mapbox emulator's install has always used
APK="$OUT/app-testbed-mapbox$([[ $ENV == local ]] && echo -local)${STUB:+-stub}${NO_R8:+-nor8}${TESTBED_APK_TAG:+-$TESTBED_APK_TAG}.apk"   # (T420) TESTBED_APK_TAG: an experiment build beside the others
# (T1155, T1433) the KEPT Mapbox emulator: its one install is never uninstalled or cleared without a reason (KEPT=1)
KEPT_AVD=${TESTBED_MAPBOX_AVD:-n1_pixel_mapbox}
if [[ $AVD == "$KEPT_AVD" ]]; then KEPT=1; else KEPT=; fi
(( FRESH )) && [[ -n $KEPT ]] && { echo "session.sh: --fresh would uninstall the app on the kept $AVD: a NEW monthly user; refused" >&2; exit 2; }
export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
log() { echo "[testbed $(date +%T)] $*"; }
# (T1547) the JDK Gradle can run: a JAVA_HOME it cannot (Temurin 27, rc.2) gives way to Android Studio's, said here
source "$ROOT/deploy/lib/java-home.sh"
if java_home_pick; then [[ -n $JAVA_HOME_SWITCHED ]] && log "$JAVA_HOME_NOTE"; else log "WARNING $JAVA_HOME_BAD"; fi
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/maestro/bin:$PATH"
# (T1003) R8 is on unless --no-r8 (plugins/with-r8.js reads CANIFISHTHIS_NO_R8 at prebuild and refuses a blank one)
if [[ -n $NO_R8 ]]; then export CANIFISHTHIS_NO_R8=$NO_R8; log "R8 OFF (--no-r8): $NO_R8"; fi
# (T1155, T1433) the Mapbox public token, checked before the lock (mapbox-token.js; never printed)
node -e 'require(process.argv[1]).mapboxToken()' "$ROOT/app/apps/mobile/mapbox-token.js" || { log "no usable Mapbox public token (above)"; exit 1; }
log "Mapbox: the public token is present (never printed)"
# (T534) a KEPT APK must be the build of HEAD (clean tree) — checked here, before the heavy lock waits
if (( ! BUILD )) && [[ -f $APK ]]; then
  node "$HERE/lib/build-stamp.mjs" check "$APK" ${ALLOW_STALE:+--allow-stale "$ALLOW_STALE"} || exit 1
fi
# heavy-precheck: yes — scripts/heavy.sh runs this far with HEAVY_PRECHECK=1 BEFORE it waits for the lock, so a bad flag
# or env (above) fails at once (T483; caught 2026-11-09: a bad env failed only after the wait)
[[ -n ${HEAVY_PRECHECK:-} ]] && { log "precheck ok (flags + env)"; exit 0; }
source "$HERE/lib/xcrun-shim.sh"   # (T313) Maestro's startup `xcrun simctl list -j` must not hang on Xcode's first launch
source "$HERE/lib/emu-stop.sh"     # (T1450) sync and a clean power-off before any kill: a bare kill lost the kept AVD's app

EMU_PID=""
cleanup() {
  log "shutting down"
  [[ -f $OUT/gradle-used ]] && (cd "$ROOT/app/apps/mobile/android" && ./gradlew "${GRADLE_OWN[@]}" --stop >/dev/null 2>&1; rm -f "$OUT/gradle-used")
  # cleared BEFORE the stop: a second signal (or EXIT after one) re-enters cleanup while emu_stop waits; stop once
  local pid=$EMU_PID; EMU_PID=""
  [[ -n $pid ]] && emu_stop "$SERIAL" "$pid"
  rm -f "$OUT/SERIAL"
}
trap cleanup EXIT INT TERM

# 0. THE RIGHT PHONE, asked before the APK build (T1493: a run on the wrong one was found only at its end) and again at the boot
PORT=${TESTBED_PORT:-5580}
SERIAL="emulator-$PORT"
source "$HERE/lib/phone-ours.sh"
emulator -list-avds 2>/dev/null | grep -qxF "$AVD" || { log "this Mac has no emulator named '$AVD' (emulator -list-avds): refusing"; exit 1; }
if adb devices | grep -q "^$SERIAL"; then phone_ours || exit 1; fi
log "phone: $AVD on $SERIAL"

# 1. THE APK — a release build (JS bundled: no Metro, no dev LogBox toasts over the tab bar) reading STAGING on the T251
#    test channel, environment switch on (the Updates log). arm64 only (the emulator's ABI on Apple silicon).
if (( BUILD )) || [[ ! -f $APK ]]; then
  log "building the APK"
  cd "$ROOT/app/apps/mobile"
  ../../node_modules/.bin/expo prebuild --platform android --no-install --clean >"$OUT/prebuild.log" 2>&1 || { log "prebuild failed (out/prebuild.log)"; exit 1; }
  # --local reads http://localhost:39217: a release build refuses cleartext unless the manifest allows it. Patched AFTER
  # prebuild (which regenerates android/), so it never reaches a store build.
  if [[ $ENV == local || -n $STUB ]]; then
    sed -i '' 's/<application /<application android:usesCleartextTraffic="true" /' android/app/src/main/AndroidManifest.xml
    grep -q 'usesCleartextTraffic="true"' android/app/src/main/AndroidManifest.xml || { log "cleartext patch failed"; exit 1; }
  fi
  # (T242) --crash-stub: crash reports go to the local stub (crash-stub/server.mjs, the worker's own handler), never staging
  [[ -n $STUB ]] && export EXPO_PUBLIC_CRASH_URL="http://localhost:$STUB_PORT/crash"
  # (T360) every test-bed APK is profileable from the shell, so Perfetto's heapprofd can say where native memory goes
  # (`app/tools/testbed/heapprof.sh`). Patched after prebuild like the cleartext line: never in a store build.
  sed -i '' 's#</application>#<profileable android:shell="true"/></application>#' android/app/src/main/AndroidManifest.xml
  grep -q 'profileable android:shell="true"' android/app/src/main/AndroidManifest.xml || { log "profileable patch failed"; exit 1; }
  # the JS bundle task does not see EXPO_PUBLIC_* as inputs: a bundle made with another env must not be reused
  rm -rf android/app/build/generated/assets/createBundleReleaseJsAndAssets android/app/build/generated/res/createBundleReleaseJsAndAssets \
         android/app/build/intermediates/assets/release
  touch "$OUT/gradle-used"
  # --local: the phone's loopback, carried to this machine by `adb reverse` (below); then the channel (T1573: `test` on staging's origin only, lib/update-channel.sh)
  if [[ $ENV == local ]]; then export EXPO_PUBLIC_DATA_BASE=http://${TESTBED_LOCAL_HOST:-127.0.0.1}:${TESTBED_LOCAL_PORT:-39217}; fi
  source "$ROOT/app/tools/testbed/lib/update-channel.sh"
  CHANNEL=$(testbed_channel)
  source "$ROOT/app/tools/testbed/lib/test-tag.sh"   # (T595) every test-bed build is tagged `test`
  t0=$(date +%s)
  # (T534) the build names its commit in the app (EXPO_PUBLIC_GIT_SHA, as build-apk.sh) and in a sidecar stamp below
  export EXPO_PUBLIC_GIT_SHA=$(git -C "$ROOT" rev-parse HEAD)
  ( cd android && EXPO_PUBLIC_CONTACT=support@canifishthis.ca EXPO_PUBLIC_APP_ENV=$ENV EXPO_PUBLIC_ENV_SWITCH=1 EXPO_PUBLIC_UPDATE_CHANNEL=$CHANNEL EXPO_PUBLIC_PAN_PROBE=${TESTBED_PROBE:-1} EXPO_PUBLIC_MAP_LAB=1 \
      ./gradlew "${GRADLE_OWN[@]}" app:assembleRelease --max-workers=4 -PreactNativeArchitectures=arm64-v8a -x lint ) >"$OUT/gradle.log" 2>&1 \
    || { log "gradle failed (out/gradle.log)"; tail -30 "$OUT/gradle.log"; exit 1; }
  cp android/app/build/outputs/apk/release/app-release.apk "$APK"
  # (T534, T1155) the APK's map library, its build id recorded in <apk>.stamp.json with the commit and the tree's dirtiness
  READELF=$(ls -d "$ANDROID_HOME"/ndk/*/toolchains/llvm/prebuilt/darwin-x86_64/bin/llvm-readelf 2>/dev/null | tail -1)
  [[ -n $READELF ]] || { log "no llvm-readelf under $ANDROID_HOME/ndk: cannot name the Mapbox library's build id"; exit 1; }
  so_id() { local d; d=$(mktemp -d); unzip -q -o "$1" "$2" -d "$d"; "$READELF" -n "$d/$2" | awk '/Build ID/ {print $3}'; rm -rf "$d"; }
  # (T1155, T1433) ONE MAP SDK, proved on the artifact: Mapbox's library in, MapLibre's out
  LIBS=$(unzip -Z1 "$APK" 'lib/arm64-v8a/*' 2>/dev/null)
  grep -qx 'lib/arm64-v8a/libmaplibre.so' <<<"$LIBS" && { rm -f "$APK"; log "the APK carries libmaplibre.so: the phone map is Mapbox only (T1433); refusing (APK removed)"; exit 1; }
  grep -qx 'lib/arm64-v8a/libmapbox-maps.so' <<<"$LIBS" || { rm -f "$APK"; log "the APK has no libmapbox-maps.so (its libs: $(echo $LIBS)); refusing (APK removed)"; exit 1; }
  # (T1155) THE TOKEN IN THE APK, never printed: no Mapbox SECRET token in any file of it; the public one in Mapbox's
  # own string resource (resources.arsc, written at prebuild by plugins/with-mapbox-trial.js), never in the JS bundle
  unzip -p "$APK" | LC_ALL=C grep -aqE 'sk\.eyJ[A-Za-z0-9._-]{20,}' && { rm -f "$APK"; log "the APK holds a Mapbox SECRET token (sk.); refusing (APK removed)"; exit 1; }
  MBX_TOKEN=$(node -e 'process.stdout.write(require(process.argv[1]).mapboxToken())' "$ROOT/app/apps/mobile/mapbox-token.js") && [[ -n $MBX_TOKEN ]] || { log "no Mapbox token to check the APK against"; exit 1; }
  unzip -p "$APK" assets/index.android.bundle | LC_ALL=C grep -aqF "$MBX_TOKEN" && { rm -f "$APK"; log "the Mapbox token is in the JS bundle (it belongs to the native project only); refusing (APK removed)"; exit 1; }
  unzip -p "$APK" resources.arsc | LC_ALL=C grep -aqF "$MBX_TOKEN" || { rm -f "$APK"; log "the Mapbox token is not in the APK's resources (mapbox_access_token, plugins/with-mapbox-trial.js); refusing (APK removed)"; exit 1; }
  unset MBX_TOKEN; log "token check: no secret token in the APK; the public token only in Mapbox's resource, not the JS bundle"
  MBX_GOT=$(so_id "$APK" lib/arm64-v8a/libmapbox-maps.so)
  MBX_SDK=$(node -e 'const p = require(process.argv[1]).expo.plugins.find((x) => Array.isArray(x) && x[0] === "@rnmapbox/maps"); process.stdout.write(p ? p[1].RNMapboxMapsVersion : "")' "$ROOT/app/apps/mobile/app.json")
  MBX_RN=$(cd "$ROOT/app/apps/mobile" && node -p 'require("@rnmapbox/maps/package.json").version')
  node "$HERE/lib/build-stamp.mjs" write "$APK" "$MBX_GOT" "Maps SDK $MBX_SDK, @rnmapbox/maps $MBX_RN" || { rm -f "$APK"; exit 1; }
  (cd android && ./gradlew "${GRADLE_OWN[@]}" --stop >/dev/null 2>&1); rm -f "$OUT/gradle-used"
  log "APK built in $(( $(date +%s) - t0 )) s: $APK ($(du -h "$APK" | cut -f1))"
  cd "$ROOT"
fi

# 2. THE EMULATOR — headless, its own console port so a stray emulator elsewhere is never ours
# (T1155) Mapbox counts a monthly user per install (its id is in the app's data). (T1433, owner 2026-12-05: "testing while
# spending users is okay") every build is Mapbox, so a fresh install on n1_pixel is a new user, logged
# (lib/mapbox-users.mjs). The KEPT emulator keeps its DISK (cold boot, no snapshot) and only ever `install -r`s
if [[ -n $KEPT ]]; then
  SNAP=(-no-snapshot)
else
  SNAP=(-no-snapshot-save)
fi
if adb devices | grep -q "^$SERIAL"; then
  phone_ours || exit 1
  log "$SERIAL already up (not ours: left running at the end)"
else
  # (T420) TESTBED_EMU_ARGS: extra emulator flags (e.g. `-cores 2`); TESTBED_EMU_ECORES=1: the emulator runs at background
  # QoS (macOS `taskpolicy -b`: the efficiency cores only), a slower CPU for the whole phone — the low-end stress run
  ${TESTBED_EMU_ECORES:+taskpolicy -b} emulator -avd "$AVD" -port "$PORT" -no-window -no-audio -no-boot-anim "${SNAP[@]}" -gpu host \
    ${TESTBED_EMU_ARGS:-} >"$OUT/emulator.log" 2>&1 &
  EMU_PID=$!
  log "emulator pid $EMU_PID on $SERIAL"
fi
echo "$SERIAL" >"$OUT/SERIAL"
adb -s "$SERIAL" wait-for-device
until [[ "$(adb -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do sleep 3; done
log "booted"
adb -s "$SERIAL" shell cmd connectivity airplane-mode disable >/dev/null 2>&1   # the AVD was left in airplane mode by N1
adb -s "$SERIAL" shell settings put global http_proxy :0   # (T760) a bg-install cut off mid-run leaves its slow proxy set
adb -s "$SERIAL" shell svc wifi enable; adb -s "$SERIAL" shell svc data enable
# (T760) uninstall first: the uid's rows in the system downloader go with it (a batch cut short mid-download left
# "paused" rows that the next batch's cleared app adopted and waited on for ever)
if [[ -z $KEPT ]]; then
  unset TESTBED_KEPT_DEVICE
  adb -s "$SERIAL" uninstall ca.canifishthis.app >/dev/null 2>&1 && log "uninstalled the app left by the last batch (its system downloads with it)"
  node "$HERE/lib/mapbox-users.mjs" new "fresh install on $AVD" >/dev/null || exit 1
else
  export TESTBED_KEPT_DEVICE=$AVD
  if ! adb -s "$SERIAL" shell pm path ca.canifishthis.app 2>/dev/null | grep -q package:; then
    node "$HERE/lib/mapbox-users.mjs" new "first install on $AVD" >/dev/null || exit 1
    export TESTBED_MAPBOX_FRESH=1   # the first clean app of the batch is this install (lib/device.mjs cleanApp)
  fi
fi
log "Mapbox users this month (logged on this Mac): $(node "$HERE/lib/mapbox-users.mjs" count)"
# (T1493) a failed install ENDS the batch: it used to go on, and the run then tested the app the emulator already held (a
# PR's phone pictures from an older build). A downgrade (the kept emulator holds a newer versionCode, e.g. from a release
# branch build) is retried once with -d, which keeps the app's data like -r does; said aloud.
INST=$(adb -s "$SERIAL" install -r "$APK" 2>&1)
if [[ $INST == *INSTALL_FAILED_VERSION_DOWNGRADE* ]]; then
  log "install: ${INST##*Failure } -> retrying with -d (downgrade, data kept)"
  INST=$(adb -s "$SERIAL" install -r -d "$APK" 2>&1)
fi
[[ $INST == *Success* ]] || { log "install of $APK FAILED: $INST"; exit 1; }
log "installed $APK"
# (T242) the stub APK's crash address is the phone's localhost:<port>, carried to this machine's stub
if [[ -n $STUB ]]; then adb -s "$SERIAL" reverse "tcp:$STUB_PORT" "tcp:$STUB_PORT" >/dev/null && log "crash stub: phone localhost:$STUB_PORT → this machine"; fi
export TESTBED_STUB_PORT=$STUB_PORT TESTBED_STUB=${STUB:-}
if [[ $ENV == local ]]; then
  curl -sf -o /dev/null http://localhost:${TESTBED_LOCAL_PORT:-39217}/release/LATEST || { log "--local: no data server on :${TESTBED_LOCAL_PORT:-39217} (pnpm tiles)"; exit 1; }
  # (T1445) the loopback host reaches this machine only through adb reverse (W46: a failed reverse stops the session)
  if [[ ${TESTBED_LOCAL_HOST:-127.0.0.1} == 127.0.0.1 || ${TESTBED_LOCAL_HOST:-} == localhost ]]; then
    adb -s "$SERIAL" reverse "tcp:${TESTBED_LOCAL_PORT:-39217}" "tcp:${TESTBED_LOCAL_PORT:-39217}" >/dev/null \
      || { log "--local: adb reverse of :${TESTBED_LOCAL_PORT:-39217} failed"; exit 1; }
  fi
  log "local data: http://${TESTBED_LOCAL_HOST:-127.0.0.1}:${TESTBED_LOCAL_PORT:-39217} (this machine)"
fi

# 3. THE BATCH (capped; no command: build/boot/install only, then shut down)
(( ${#CMD[@]} )) || { log "no command: built/booted/installed only"; exit 0; }
log "running (cap ${MAX_MIN} min): ${CMD[*]}"
set -m
TESTBED_SERIAL=$SERIAL TESTBED_ENV=$ENV TESTBED_APK_FILE="$APK" "${CMD[@]}" &
job=$!
end=$(( $(date +%s) + MAX_MIN * 60 ))
while kill -0 $job 2>/dev/null; do
  if (( $(date +%s) > end )); then log "cap reached: stopping the batch"; kill -TERM -$job 2>/dev/null; sleep 5; kill -KILL -$job 2>/dev/null; fi
  sleep 5
done
wait $job; rc=$?
log "command rc=$rc"; exit $rc
