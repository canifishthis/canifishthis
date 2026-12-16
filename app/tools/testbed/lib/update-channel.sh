# (T1573) THE TEST-BED UPDATE CHANNEL, in one place: `testbed_channel` prints `test` (the T251 channel: the manifest and the
# three feed indexes under staging's `test/` prefix, which deploy/staging/test-updates.mjs writes) when the build reads
# staging, and nothing (the live channel) when EXPO_PUBLIC_DATA_BASE names any other origin. Only staging has a `test/`
# prefix: this machine's data server (`pnpm tiles`, app/tools/serve-tiles.mjs) answers 404 under it, so a local build on
# the test channel opened no release (the 12-14 T1563 iOS proof needed a proxy that stripped `/test`).
# Sourced by session.sh (the Android emulator APK; its --local sets the base first) and deploy/staging/build-ios-sim.sh
# --testbed (the simulator build); app/tools/update-channel.test.ts pins both.
STAGING_DATA_ORIGIN=https://data-staging.canifishthis.ca
testbed_channel() {
  local base=${EXPO_PUBLIC_DATA_BASE:-}
  base=${base%/}
  if [[ -z $base || $base == "$STAGING_DATA_ORIGIN" ]]; then echo test; fi
}
