# T1415 — The Mapbox satellite probe asks for a real tile, not only whether api.mapbox.com answers

Status: OPEN — 1.0.1; built in the cloud 2026-12-18 (native probe; words A, the owner's pick); device run PASSED on the Mac 2026-12-18 (below); left (Claude): close it by a docs(T1415) PR once #1093 merges

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1415 | The Mapbox satellite probe asks for a real tile, not only whether api.mapbox.com answers | OPEN | this PR | close by docs(T1415) once #1093 merges (device run passed) |

Release: this release
Affects: mobile app

Source: the coordinator's follow-up to T1411 step 1 (2026-12-04): "the Mapbox imagery probe only checks
api.mapbox.com is up, so a revoked/rate-limited token gives a blank satellite while the app says it's available —
probe a real tile. File only, don't build."

## The problem
- `app/packages/core/src/imagery-providers.ts` MAPBOX `probe: () => "https://api.mapbox.com/"`; the probe
  (`app/packages/ui-native/src/imageryProbe.ts`) only learns that the host answers. That host answers without a token.
- A revoked, rotated, URL-restricted or rate-limited token (401 / 403 / 429 on tiles) leaves the satellite blank while
  the app shows the satellite as available.
- Why it is like this: the JavaScript holds no token (the native project does, T1155 "Token plan"), and a tile request
  needs one.

## What done looks like
- The probe asks for one real Mapbox Satellite tile (a z0 or low-zoom tile; small, cached) with the build's token, and
  reads its HTTP status: 200 = available; 401 / 403 = the token is refused; 429 = rate-limited; else offline.
  Say "not available" for each refusal, never a blank satellite under an "available" switch.
- The token is never printed, logged or put in an error report (T1411 MAU and token rules). Choose the path: a native
  call that uses the SDK's own token, or the public token handed to JavaScript by the build (weigh: it is a public
  `pk.` token, but today no JavaScript holds it).
- Monthly users: the probe must not count as a new Mapbox user; one request per probe window, not per screen.
- Tests: the probe's status-to-state map (200 / 401 / 403 / 429 / network error); the Esri probe is unchanged.
- Proof on `n1_pixel_mapbox` only, `install -r` only (T1411 rules), with a deliberately bad token build NOT installed
  on that AVD (use a unit test or a stubbed response for the refusal case).

## Owner
- [x] 2026-12-18 — the Layers words when the provider refuses satellite while online (picture: refused-words-options.png,
  web app on staging, Esri tiles answering 403): A "Not available" + "Satellite is not available right now. Showing the
  map." (Rec.) / B "Off for now" + "Satellite is off for now." / Today "Needs a connection". → "A: Not available (Rec.)" (2026-12-18)

## Built 2026-12-18 (cloud thread; the path chosen: a native call, so no JavaScript holds the token)
- The local Expo module `ImageryProbe` (`apps/mobile/modules/imagery-probe`, Kotlin + Swift) adds the build's token (Android's
  `mapbox_access_token` string, iOS's `MBXAccessToken`) to an `https://api.mapbox.com/` URL only and returns the HTTP status
  alone; the token and the URL with it are never logged, returned or put in an error. `@app/map/imagery-status` types it.
- `MAPBOX.probe` asks the z0 world tile `v4/mapbox.satellite/0/0/0.jpg70` (core `MAPBOX_PROBE_TILE`). Core `probeAnswer`:
  2xx up, 401 / 403 refused, 429 limited, else down. A refusal is said after one request; a "down" is still asked twice (T277).
- `useImageryReach` gives `refused`; the Layers sheet says the refusal apart (layers `refused` state), never "needs a
  connection". The web's Esri probe and tiles get the same map (a 401 / 403 / 429 tile is a refusal there too).
- Requests: one per probe window (on choosing Satellite; every 2 min while up, 30 s while down), never per screen. A tile asked
  outside the Maps SDK is a Raster Tiles API request on the account, not a monthly user (Mapbox pricing docs). Not cached
  (the ticket said "cached"): a cached 200 would hide a token revoked since. Cost: about 30 requests per hour of satellite
  use on one phone, against the Raster Tiles free tier; the owner's to weigh if satellite use grows.
- The Esri probe's URL is unchanged; its 401 / 403 / 429 now say "Not available" after one request, where any non-2xx was
  asked twice before. Review (W69, one round): a total deadline over the native request (`timeoutMs` + 500 ms) and no
  redirects followed (a 3xx reads "down"), both fixed.
- Tests: core `imagery.test.ts` (status map, reducer), ui `imagery.render.test.tsx`, ui-native `imageryProbe.test.ts` and
  `Satellite.shell.test.tsx` (the sheet's words), map `imageryStatus.test.ts` (a rejecting module is a logged refusal),
  `tools/mapbox-imagery.test.ts`. Not verified: the Kotlin and Swift compile and the real 200 (no emulator in the cloud).

## Device steps for the Mac (nothing here needs thinking)
Scenario `satellite`, the kept emulator `n1_pixel_mapbox`, port 5580, `install -r` only (T1411 rules; no bad-token build on it).
1. `TESTBED_AVD=n1_pixel_mapbox TESTBED_PORT=5580 scripts/heavy.sh t1415 30 -- bash app/tools/testbed/session.sh --build --
   node app/tools/testbed/run.mjs satellite` (lane 1 busy: `HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job-4.lock
   TESTBED_AVD=n1_pixel_b TESTBED_MAPBOX_AVD=n1_pixel_b TESTBED_PORT=5584`). The `--build` is the proof that the new
   module compiles and links (Gradle autolinks `modules/imagery-probe`).
2. Pass: online the imagery is drawn and the sheet shows no "Needs a connection" and no "Not available" (the scenario fails
   on either); in airplane mode it says it needs a connection. Online and drawn means the native probe got a 200 with the token.
3. `adb -s emulator-5580 logcat -d | grep "\[imagery\]"`: no "probe: refused" line online. Paste the result here and close
   T1415 (one PR, docs(T1415)). iOS: the Swift half compiles in the next iOS build; no
   separate run is owed.


## Device run (Mac, 2026-12-18)
On 5584 `n1_pixel_b` (lane 1 busy with T1594), the build of c73870a37 (`--build`: `modules/imagery-probe` compiled and
linked; Maps SDK 11.33.0, @rnmapbox/maps 10.3.19). `satellite`: PASS 3/3 in 117 s. Online: imagery drawn, sheet
"Satellite | Satellite", no "Needs a connection", no "Not available". Airplane mode: "NEEDS A CONNECTION". `[imagery]`
lines online: 0 in logcat and 0 in the app log, so no "probe: refused" (the probe logs only refused, limited or down).
