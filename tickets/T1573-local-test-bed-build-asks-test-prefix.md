# T1573 — A test-bed build on this machine's data asks for /test/release/manifest.json and gets 404

Status: IN PROGRESS — built and tested 2026-12-14 (branch fix/T1573-serve-tiles-test-prefix); left (Claude): merge, then the next local test-bed run opens its release with no proxy.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1573 | Local test-bed build asks /test/ (404): test channel on staging only | IN PROGRESS | — | merge; next local test-bed run (Claude) |

Source: the rc.3 release chat, 2026-12-14. The T1563 iOS proof's simulator build read this machine's data server
(`pnpm tiles`, app/tools/serve-tiles.mjs) and asked for `/test/release/manifest.json`; serve-tiles answers 404 under
`/test`, so the proof needed a proxy that stripped `/test`.

## Cause
`deploy/staging/build-ios-sim.sh --testbed` always set `EXPO_PUBLIC_UPDATE_CHANNEL=test`. The T251 test channel reads
the manifest and the three feed indexes under `test/` on the data origin, and only staging has that prefix
(`deploy/staging/test-updates.mjs` writes it). The Android test bed already had the rule: `session.sh --local` builds
with no channel.

## Which fix
The build stops asking for `test/` off staging. Serving `/test/…` as the live files in serve-tiles was the other choice. It
would make a test-channel scenario quietly read live files locally, where nothing writes a test/ release.

## Work (done)
- `app/tools/testbed/lib/update-channel.sh`: `testbed_channel` prints `test` when EXPO_PUBLIC_DATA_BASE is unset or
  staging's origin, else nothing (live). One place, like `lib/test-tag.sh`.
- `session.sh` and `build-ios-sim.sh --testbed` take the channel from it; the iOS build prints the channel it chose.
- `app/tools/update-channel.test.ts`: the rule per origin, and both scripts source the lib and name no channel of their
  own (mutation-checked: `UPDATE_CHANNEL=test` back in build-ios-sim.sh fails it).
