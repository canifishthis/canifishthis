#!/usr/bin/env bash
# (T1791) COMPILE OUR OWN KOTLIN, SWIFT AND C, the modules in apps/mobile/modules, and nothing else of the app. No type
# check, test or JS bundle reads them, so a mistake showed only in a whole phone build on the Mac. app-ci.yml runs this
# when they change (scripts/ci_paths.py PHONE_CODE).
#   app/tools/phone-code.sh android    each module's release library, and the JVM tests of the modules that have some
#   app/tools/phone-code.sh ios        each module's pod for the simulator (a Mac with Xcode and CocoaPods)
# It compiles: it does not run on a phone, sign, shrink (R8) or link the app. The generated android/ or ios/ folder must
# not be there yet: a developer's holds a signing key and build output that are not this script's to touch.
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
P=${1:-}
[[ $P == android || $P == ios ]] || { echo "usage: phone-code.sh android|ios" >&2; exit 2; }
[[ ! -e $P ]] || { echo "phone-code: $PWD/$P is there already: run this in a fresh checkout (git worktree)" >&2; exit 2; }
# the config's plugins ask for a token (plugins/with-mapbox-trial.js); nothing here draws a map, so a made-up one will do
export MAPBOX_PUBLIC_TOKEN=${MAPBOX_PUBLIC_TOKEN:-pk.test} CI=1 EXPO_NO_TELEMETRY=1
npx expo prebuild --platform "$P" --no-install

if [[ $P == android ]]; then
  tasks=()
  for g in modules/*/android/build.gradle; do
    m=${g#modules/}; m=${m%%/*}
    tasks+=(":$m:assembleRelease")
    [[ ! -d modules/$m/android/src/test ]] || tasks+=(":$m:testDebugUnitTest")   # AGP 9 gives only the debug build its tests
  done
  echo "phone-code: ${tasks[*]}"
  cd android
  exec ./gradlew --no-daemon -PreactNativeArchitectures=arm64-v8a "${tasks[@]}"
fi
targets=()
for s in modules/*/ios/*.podspec; do targets+=(-target "$(basename "$s" .podspec)"); done
echo "phone-code: ${targets[*]}"
(cd ios && LANG=en_US.UTF-8 pod install)
exec xcodebuild -project ios/Pods/Pods.xcodeproj "${targets[@]}" -configuration Release -sdk iphonesimulator \
  ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO -quiet build
