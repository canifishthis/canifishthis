# T1573 — A test-bed build on this machine's data asks for /test/release/manifest.json and gets 404

Status: DONE — 9207f708e — merged (#914); proof 2026-12-14: a local iOS test-bed build opened its release with no proxy

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1573 | Local test-bed build asks /test/ (404): test channel on staging only | DONE | 9207f708e | — |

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

## Proof (2026-12-14, after #914 merged at 3eb2355af)
`build-ios-sim.sh --testbed` with `EXPO_PUBLIC_DATA_BASE=http://localhost:39217` (this machine's serve-tiles on the
candidate r-cfb8e97ccdb7, behind a pass-through proxy that logged every request, nothing rewritten) printed
`update channel: live (data http://localhost:39217)`. On the kept n1_iphone_mapbox (installed over, no --fresh),
`run-ios.mjs first-open map`: 2/2 PASS. The map came up in 23 s, About said "Data source: Staging · localhost:39217",
and the cold-start map was painted. The app made 0 requests under `/test/`: `/release/manifest.json` 200, the release's
`water-….sqlite.gz` and `lake-facts-….bin.gz` 200, and the atlas range 206. The `/feeds/live/index.json` 404s are this
machine's: it has no local gauge feed published (only `clim.json`), which is not this ticket's concern.
