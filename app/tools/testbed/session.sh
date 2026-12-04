#!/bin/bash
# (T255) ONE TEST-BED BATCH under the heavy lock: boot the emulator, build (or reuse) the test-bed APK, install it, run
# one scenario batch (a capped command), shut down. Run it ONLY through scripts/heavy.sh (the emulator and Gradle are heavy):
#
#   scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh [--build] [--max-min 45] -- <command…>
#
#   --build        rebuild the APK (else reuse app/tools/testbed/out/app-testbed.apk when it exists)
#   --max-min N    the command's wall-clock cap (default 45): past it the command is stopped and the session ends
#   --local        (T354/T360) build/run an APK reading THIS machine's data server (`pnpm tiles`, :39217, as 10.0.2.2:
#                  the emulator's own name for this machine)
#   --allow-stale "<reason>"  (T534) use a kept APK although its stamp says another commit than HEAD, a dirty tree, or no stamp:
#                  the reason is printed. Without it such an APK is refused BEFORE the heavy lock.
#   --stock-maplibre="<reason>"  (T534) build/use the STOCK MapLibre SDK (own APK name, `-stock`). The default is the pinned
#                  upstream build (T978, app/tools/maplibre-android/pin.env, cache/maplibre/<MLN_VERSION>), as every shipped APK.
#   --no-r8="<reason>"  (T1003) build with R8 OFF (own APK name, `-nor8`): a comparison build only. Every shipped build has
#                  R8 on (plugins/with-r8.js); build-apk.sh refuses this escape (CANIFISHTHIS_NO_R8) for every build it makes.
#   --engine mapbox  (T1155) the Mapbox trial build (EXPO_PUBLIC_MAP_ENGINE=mapbox, own APK name, `-mapbox`): no MapLibre
#                  at all (the APK is refused if it carries libmaplibre.so or lacks libmapbox-maps.so); needs the trial's
#                  public token (map-engine.js mapboxToken, checked before the lock). Unset, the build is MapLibre's.
#   --opengl       (T360) build with MapLibre's OpenGL variant instead of Vulkan (app.json changed for the build only)
#                  instead of staging: for a release that is promoted locally but not uploaded (SALMON_NEEDS)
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
AVD=${TESTBED_AVD:-n1_pixel}
ENGINE=maplibre; BUILD=0; MAX_MIN=45; CMD=(); ENV=staging; VARIANT=; STUB=; ALLOW_STALE=; STOCK_MLN=; STUB_PORT=${TESTBED_STUB_PORT:-39256}
NO_R8=${CANIFISHTHIS_NO_R8:-}   # (T1003) set in the environment it is the flag: the APK name says so either way
while (( $# )); do
  case $1 in
    --build) BUILD=1 ;;
    --crash-stub) STUB=1 ;;
    --local) ENV=local ;;
    --opengl) VARIANT=opengl ;;
    --engine) ENGINE=${2:-}; shift ;;
    --allow-stale) ALLOW_STALE=${2:-}; shift; [[ -n ${ALLOW_STALE// /} ]] || { echo "session.sh: --allow-stale needs a reason" >&2; exit 2; } ;;
    --stock-maplibre) echo 'session.sh: --stock-maplibre needs a reason: --stock-maplibre="<why the stock SDK>"' >&2; exit 2 ;;
    --stock-maplibre=*) STOCK_MLN=${1#--stock-maplibre=}; [[ -n ${STOCK_MLN// /} ]] || { echo "session.sh: --stock-maplibre= needs a reason" >&2; exit 2; } ;;
    --no-r8) echo 'session.sh: --no-r8 needs a reason: --no-r8="<why R8 off>"' >&2; exit 2 ;;
    --no-r8=*) NO_R8=${1#--no-r8=}; [[ -n ${NO_R8// /} ]] || { echo "session.sh: --no-r8= needs a reason" >&2; exit 2; } ;;
    --max-min) MAX_MIN=$2; shift ;;
    --) shift; CMD=("$@"); break ;;
    *) echo "session.sh: unknown $1" >&2; exit 2 ;;
  esac; shift
done
# (T1155) the engine is the flag's, never an inherited EXPO_PUBLIC_MAP_ENGINE: map-engine.js names the engines
[[ $ENGINE == maplibre || $ENGINE == mapbox ]] || { echo "session.sh: --engine $ENGINE: the engines are maplibre, mapbox (app/apps/mobile/map-engine.js)" >&2; exit 2; }
if [[ $ENGINE == mapbox ]]; then export EXPO_PUBLIC_MAP_ENGINE=mapbox; else unset EXPO_PUBLIC_MAP_ENGINE; fi
APK="$OUT/app-testbed$([[ $ENGINE == mapbox ]] && echo -mapbox)$([[ $ENV == local ]] && echo -local)${VARIANT:+-$VARIANT}${STUB:+-stub}${STOCK_MLN:+-stock}${NO_R8:+-nor8}${TESTBED_APK_TAG:+-$TESTBED_APK_TAG}.apk"   # (T420) TESTBED_APK_TAG: an experiment build beside the others
export JAVA_HOME=${JAVA_HOME:-"/Applications/Android Studio.app/Contents/jbr/Contents/Home"}
export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/maestro/bin:$PATH"
log() { echo "[testbed $(date +%T)] $*"; }
# (T1003) R8 is on unless --no-r8 (plugins/with-r8.js reads CANIFISHTHIS_NO_R8 at prebuild and refuses a blank one)
if [[ -n $NO_R8 ]]; then export CANIFISHTHIS_NO_R8=$NO_R8; log "R8 OFF (--no-r8): $NO_R8"; fi
# (T534, owner 2026-11-09; T978, owner 2026-11-22) EVERY test-bed APK carries the PINNED upstream MapLibre
# (app/tools/maplibre-android/pin.env, no patch) unless --stock-maplibre="<reason>": the same default as
# deploy/staging/build-apk.sh, so "emulator green" describes the library that ships. An explicit MLN_LOCAL_MAVEN other than
# the default (an experiment repo) keeps its own APK name via TESTBED_APK_TAG, and its stamp says LOCAL, not pinned.
# shellcheck source=../maplibre-android/pin.env
source "$ROOT/app/tools/maplibre-android/pin.env"
MLN_DEFAULT="$ROOT/cache/maplibre/$MLN_VERSION"
MLN_AAR=; MLN_KIND=
if [[ $ENGINE == mapbox ]]; then
  # (T1155) no MapLibre in a Mapbox build: its flags and an experiment repo are refused, not ignored
  [[ -z $STOCK_MLN && -z $VARIANT && -z ${MLN_LOCAL_MAVEN:-} ]] || { log "--engine mapbox links no MapLibre: drop --stock-maplibre, --opengl and MLN_LOCAL_MAVEN"; exit 1; }
  node -e 'require(process.argv[1]).mapboxToken()' "$ROOT/app/apps/mobile/map-engine.js" || { log "--engine mapbox: no usable trial token (above)"; exit 1; }
  log "MAPBOX engine (T1155 trial): the token is present (never printed)"
elif [[ -n $STOCK_MLN ]]; then
  [[ -z ${MLN_LOCAL_MAVEN:-} ]] || { log "--stock-maplibre with MLN_LOCAL_MAVEN set: pick one"; exit 1; }
  log "STOCK MapLibre (--stock-maplibre): $STOCK_MLN"
else
  export MLN_LOCAL_MAVEN=${MLN_LOCAL_MAVEN:-$MLN_DEFAULT}
  if [[ $MLN_LOCAL_MAVEN != "$MLN_DEFAULT" ]]; then
    [[ -n ${TESTBED_APK_TAG:-} ]] || { log "MLN_LOCAL_MAVEN=$MLN_LOCAL_MAVEN is not the pinned repo ($MLN_DEFAULT): it needs TESTBED_APK_TAG (e.g. exp1) so the default APK is kept"; exit 1; }
  fi
  [[ -z $VARIANT ]] || { log "the pinned MapLibre is the Vulkan SDK: drop --$VARIANT, or say why with --stock-maplibre=\"<reason>\""; exit 1; }
  MLN_AAR=$(find -L "$MLN_LOCAL_MAVEN" -name 'android-sdk-vulkan-*.aar' 2>/dev/null)
  # (T978) the fix said: from a worktree, the link to the main checkout's repo (deploy/lib/build-links.sh build_fix)
  [[ -n $MLN_AAR && $(echo "$MLN_AAR" | wc -l) -eq 1 ]] || {
    fix=$(cd "$ROOT" && source deploy/lib/build-links.sh && build_fix "${MLN_LOCAL_MAVEN#"$(pwd -P)"/}" "app/tools/maplibre-android/build.sh makes it (its README)")
    log "MLN_LOCAL_MAVEN=$MLN_LOCAL_MAVEN must hold exactly one android-sdk-vulkan AAR (found: ${MLN_AAR:-none}): $fix"; exit 1; }
  # (T978 review 2) "pinned" is build-apk.sh's own rule (the file name AND build.sh's SOURCE.txt naming MLN_COMMIT,
  # build-links.sh mln_pinned_aar): a test-bed stamp never says pinned of an AAR every store build refuses
  if [[ -n $(cd "$ROOT" && source deploy/lib/build-links.sh && mln_pinned_aar "$MLN_LOCAL_MAVEN") ]]; then MLN_KIND=pinned
  elif [[ $MLN_LOCAL_MAVEN == "$MLN_DEFAULT" ]]; then
    log "$MLN_AAR is not the pinned $MLN_VERSION (its file name, or SOURCE.txt not naming $MLN_COMMIT; pin.env): rebuild it, app/tools/maplibre-android/build.sh"; exit 1
  else MLN_KIND=local; log "EXPERIMENT MapLibre (not the pin): $MLN_AAR"; fi
fi
# (T534) a KEPT APK must be the build of HEAD (clean tree) — checked here, before the heavy lock waits
if (( ! BUILD )) && [[ -f $APK ]]; then
  node "$HERE/lib/build-stamp.mjs" check "$APK" ${ALLOW_STALE:+--allow-stale "$ALLOW_STALE"} || exit 1
fi
# heavy-precheck: yes — scripts/heavy.sh runs this far with HEAVY_PRECHECK=1 BEFORE it waits for the lock, so a bad flag
# or env (above) fails at once (T483; caught 2026-11-09: MLN_LOCAL_MAVEN without TESTBED_APK_TAG failed after the wait)
[[ -n ${HEAVY_PRECHECK:-} ]] && { log "precheck ok (flags + env)"; exit 0; }
source "$HERE/lib/xcrun-shim.sh"   # (T313) Maestro's startup `xcrun simctl list -j` must not hang on Xcode's first launch

EMU_PID=""
cleanup() {
  log "shutting down"
  [[ -f $OUT/gradle-used ]] && (cd "$ROOT/app/apps/mobile/android" && ./gradlew "${GRADLE_OWN[@]}" --stop >/dev/null 2>&1; rm -f "$OUT/gradle-used")
  if [[ -n $EMU_PID ]]; then
    adb -s "$SERIAL" emu kill >/dev/null 2>&1; sleep 5
    kill -0 "$EMU_PID" 2>/dev/null && kill "$EMU_PID"
  fi
  rm -f "$OUT/SERIAL"
}
trap cleanup EXIT INT TERM

# 1. THE APK — a release build (JS bundled: no Metro, no dev LogBox toasts over the tab bar) reading STAGING on the T251
#    test channel, environment switch on (the Updates log). arm64 only (the emulator's ABI on Apple silicon).
if (( BUILD )) || [[ ! -f $APK ]]; then
  log "building the APK"
  cd "$ROOT/app/apps/mobile"
  if [[ -n $VARIANT ]]; then
    MJSON="$ROOT/app/apps/mobile/app.json"
    cp "$MJSON" "$OUT/app.json.keep"; trap 'cp "$OUT/app.json.keep" "$MJSON" 2>/dev/null; cleanup' EXIT INT TERM
    sed -i '' "s/\"nativeVariant\": \"vulkan\"/\"nativeVariant\": \"$VARIANT\"/" app.json
    grep -q "\"nativeVariant\": \"$VARIANT\"" app.json || { log "--$VARIANT: app.json not changed"; exit 1; }
  fi
  ../../node_modules/.bin/expo prebuild --platform android --no-install --clean >"$OUT/prebuild.log" 2>&1 || { log "prebuild failed (out/prebuild.log)"; exit 1; }
  if [[ -n $VARIANT ]]; then cp "$OUT/app.json.keep" "$MJSON"; trap cleanup EXIT INT TERM; fi   # restored: the plain trap again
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
  CHANNEL=test
  # --local: the emulator's name for this machine, and no update channel (the test channel is staging's `test/` prefix)
  if [[ $ENV == local ]]; then export EXPO_PUBLIC_DATA_BASE=http://10.0.2.2:39217; CHANNEL=; fi
  source "$ROOT/app/tools/testbed/lib/test-tag.sh"   # (T595) every test-bed build is tagged `test`
  t0=$(date +%s)
  # (T534) the build names its commit in the app (EXPO_PUBLIC_GIT_SHA, as build-apk.sh) and in a sidecar stamp below
  export EXPO_PUBLIC_GIT_SHA=$(git -C "$ROOT" rev-parse HEAD)
  ( cd android && EXPO_PUBLIC_APP_ENV=$ENV EXPO_PUBLIC_ENV_SWITCH=1 EXPO_PUBLIC_UPDATE_CHANNEL=$CHANNEL EXPO_PUBLIC_PAN_PROBE=${TESTBED_PROBE:-1} EXPO_PUBLIC_MAP_LAB=1 \
      ./gradlew "${GRADLE_OWN[@]}" app:assembleRelease --max-workers=4 -PreactNativeArchitectures=arm64-v8a -x lint ) >"$OUT/gradle.log" 2>&1 \
    || { log "gradle failed (out/gradle.log)"; tail -30 "$OUT/gradle.log"; exit 1; }
  cp android/app/build/outputs/apk/release/app-release.apk "$APK"
  # (T534) the libmaplibre.so the APK carries: the local AAR's build id (pinned or an experiment) (a Gradle cache or a missed prebuild
  # picking the stock SDK is refused), recorded either way in <apk>.stamp.json with the commit and the tree's dirtiness
  READELF=$(ls -d "$ANDROID_HOME"/ndk/*/toolchains/llvm/prebuilt/darwin-x86_64/bin/llvm-readelf 2>/dev/null | tail -1)
  [[ -n $READELF ]] || { log "no llvm-readelf under $ANDROID_HOME/ndk: cannot name the MapLibre build id"; exit 1; }
  mln_id() { local d; d=$(mktemp -d); unzip -q -o "$1" "$2" -d "$d"; "$READELF" -n "$d/$2" | awk '/Build ID/ {print $3}'; rm -rf "$d"; }
  if [[ $ENGINE == mapbox ]]; then
    # (T1155) ONE MAP SDK PER BUILD, proved on the artifact: Mapbox's library in, MapLibre's out
    LIBS=$(unzip -Z1 "$APK" 'lib/arm64-v8a/*' 2>/dev/null)
    grep -qx 'lib/arm64-v8a/libmaplibre.so' <<<"$LIBS" && { rm -f "$APK"; log "the Mapbox APK carries libmaplibre.so: two map SDKs; refusing (APK removed)"; exit 1; }
    grep -qx 'lib/arm64-v8a/libmapbox-maps.so' <<<"$LIBS" || { rm -f "$APK"; log "the Mapbox APK has no libmapbox-maps.so (its libs: $(echo $LIBS)); refusing (APK removed)"; exit 1; }
    # (T1155) THE TOKEN IN THE APK, never printed: no Mapbox SECRET token in any file of it; the public one in Mapbox's
    # own string resource (resources.arsc, written at prebuild by plugins/with-mapbox-trial.js), never in the JS bundle
    unzip -p "$APK" | LC_ALL=C grep -aqE 'sk\.eyJ[A-Za-z0-9._-]{20,}' && { rm -f "$APK"; log "the Mapbox APK holds a Mapbox SECRET token (sk.); refusing (APK removed)"; exit 1; }
    MBX_TOKEN=$(node -e 'process.stdout.write(require(process.argv[1]).mapboxToken())' "$ROOT/app/apps/mobile/map-engine.js") && [[ -n $MBX_TOKEN ]] || { log "--engine mapbox: no token to check the APK against"; exit 1; }
    unzip -p "$APK" assets/index.android.bundle | LC_ALL=C grep -aqF "$MBX_TOKEN" && { rm -f "$APK"; log "the Mapbox token is in the JS bundle (it belongs to the native project only); refusing (APK removed)"; exit 1; }
    unzip -p "$APK" resources.arsc | LC_ALL=C grep -aqF "$MBX_TOKEN" || { rm -f "$APK"; log "the Mapbox token is not in the APK's resources (mapbox_access_token, plugins/with-mapbox-trial.js); refusing (APK removed)"; exit 1; }
    unset MBX_TOKEN; log "token check: no secret token in the APK; the public token only in Mapbox's resource, not the JS bundle"
    MBX_GOT=$(mln_id "$APK" lib/arm64-v8a/libmapbox-maps.so)
    MBX_SDK=$(sed -n 's/^const MAPBOX_SDK = "\(.*\)";$/\1/p' "$ROOT/app/apps/mobile/app.config.js")
    MBX_RN=$(cd "$ROOT/app/apps/mobile" && node -p 'require("@rnmapbox/maps/package.json").version')
    node "$HERE/lib/build-stamp.mjs" write "$APK" mapbox "$MBX_GOT" "Maps SDK $MBX_SDK, @rnmapbox/maps $MBX_RN" || { rm -f "$APK"; exit 1; }
  else
  MLN_GOT=$(mln_id "$APK" lib/arm64-v8a/libmaplibre.so)
  if [[ -n $MLN_AAR ]]; then
    MLN_WANT=$(mln_id "$MLN_AAR" jni/arm64-v8a/libmaplibre.so)
    [[ -n $MLN_WANT && $MLN_GOT == "$MLN_WANT" ]] || { rm -f "$APK"; log "the APK's libmaplibre.so is build id '$MLN_GOT', not the local AAR's '$MLN_WANT'; refusing (APK removed)"; exit 1; }
  fi
  node "$HERE/lib/build-stamp.mjs" write "$APK" "${MLN_KIND:-stock}" "$MLN_GOT" "${STOCK_MLN:-$(basename "$MLN_AAR" .aar | sed "s/^android-sdk-vulkan-//")}" || { rm -f "$APK"; exit 1; }
  fi
  (cd android && ./gradlew "${GRADLE_OWN[@]}" --stop >/dev/null 2>&1); rm -f "$OUT/gradle-used"
  log "APK built in $(( $(date +%s) - t0 )) s: $APK ($(du -h "$APK" | cut -f1))"
  cd "$ROOT"
fi

# 2. THE EMULATOR — headless, its own console port so a stray emulator elsewhere is never ours
# (T1155, owner: "dont use up MAU for mapbox dev should only be a single user ideally") Mapbox counts a monthly user
# per install (its id is in the app's data): a Mapbox run uses its own emulator with its DISK KEPT (cold boot, no
# snapshot) and only ever `install -r`s, so one install, one user, run after run (lib/mapbox-users.mjs logs any new one)
if [[ $ENGINE == mapbox ]]; then
  AVD=${TESTBED_MAPBOX_AVD:-n1_pixel_mapbox}; SNAP=(-no-snapshot)
else
  SNAP=(-no-snapshot-save)
fi
PORT=${TESTBED_PORT:-5580}
SERIAL="emulator-$PORT"
if adb devices | grep -q "^$SERIAL"; then
  # (T1155 review) a running emulator is used only when it is THIS run's AVD: a MapLibre run on the Mapbox emulator would
  # uninstall its one Mapbox user; a Mapbox run on another would install over its app without the users log
  UP_AVD=$(adb -s "$SERIAL" emu avd name 2>/dev/null | head -1 | tr -d '\r')
  [[ $UP_AVD == "$AVD" ]] || { log "$SERIAL is already up with AVD '$UP_AVD', not this run's '$AVD': refusing (stop it, or TESTBED_PORT=<another port>)"; exit 1; }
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
if [[ $ENGINE != mapbox ]]; then
  adb -s "$SERIAL" uninstall ca.canifishthis.app >/dev/null 2>&1 && log "uninstalled the app left by the last batch (its system downloads with it)"
else
  export TESTBED_ENGINE=$ENGINE
  if ! adb -s "$SERIAL" shell pm path ca.canifishthis.app 2>/dev/null | grep -q package:; then
    node "$HERE/lib/mapbox-users.mjs" new "first install on $AVD" >/dev/null || exit 1
    export TESTBED_MAPBOX_FRESH=1   # the first clean app of the batch is this install (lib/device.mjs cleanApp)
  fi
  log "Mapbox users this month (logged on this Mac): $(node "$HERE/lib/mapbox-users.mjs" count)"
fi
adb -s "$SERIAL" install -r "$APK" >/dev/null && log "installed $APK"
# (T242) the stub APK's crash address is the phone's localhost:<port>, carried to this machine's stub
if [[ -n $STUB ]]; then adb -s "$SERIAL" reverse "tcp:$STUB_PORT" "tcp:$STUB_PORT" >/dev/null && log "crash stub: phone localhost:$STUB_PORT → this machine"; fi
export TESTBED_STUB_PORT=$STUB_PORT TESTBED_STUB=${STUB:-}
if [[ $ENV == local ]]; then
  curl -sf -o /dev/null http://localhost:39217/release/LATEST || { log "--local: no data server on :39217 (pnpm tiles)"; exit 1; }
  log "local data: http://10.0.2.2:39217 (this machine)"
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
