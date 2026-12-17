# T1415 — The Mapbox satellite probe asks for a real tile, not only whether api.mapbox.com answers

Status: OPEN — filed 2026-12-04 from T1411's review (step 1, #597); not started

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1415 | The Mapbox satellite probe asks for a real tile, not only whether api.mapbox.com answers | OPEN | — | probe a real Mapbox Satellite tile with the build's token, so a revoked or rate-limited token reads as "no satellite" |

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
