# T1409 — Recommended build order for 0.12.0 (2026-12-04)

The open tickets are in `catalogue-1.md` … `catalogue-3.md` (235, by area). This page picks from them. Sizes: S under
half a day, M one to two days, L up to a week. All lanes are Claude's unless marked; UI lanes run as the `ui` agent
type and prove the change on both map engines (AGENTS 34c).

Already set for 0.12.0 (owner 2026-12-03, T1373): "all the small UI improvements plus" the Mapbox trial (T1155), which
runs on test builds only and decides the phone map engine. On main and not yet released: the UI sweep (T1401, #577),
plain words (T1343, #583), the background-poll fix (T1402, #576). Open PR: T1408 (more map room on Conditions, #586).

## Owner steps first (they unblock the rest)
- T1373: one phone pass on the 0.11.0 build (18 lines). T1351: large text and the map lock, still owed.
- T1378: one whole-options question (satellite on every map) before the UI lane builds it.

## Option A — four lanes, app and data together (recommended)
1. **Crashes and safety** (about 2.5 days): T1374 the PMTiles "wrong magic number" crash still climbing on 0.11.0 (S;
   read the platform split first) · T1375 two new crash kinds (S) · T1093 location settings error (S) · T1060 an error
   boundary for every screen (S) · T1381 the update download behind the notification shade (S).
2. **Small UI** (`ui` agent, about 5 days): T1377 keyboard over search results · T1379 the tapped forecast day shows
   it is picked · T1380 glossary buttons and Sources words · T1407 the "more than one water" sheet words · T1075 the
   Gear line on lakes · T1403 text sizes from tokens, depth lines follow the units (M) · T1303 map tab colour follows
   faster (M) · T1378 satellite on every map (M, after your pick).
3. **Map speed** (about 3 days): T1376 measure the pan lag on MapLibre, then fix (M; its numbers also feed T1155 and
   T492) · T1264 the map comes back to the same spot after a reload (S) · T1091 a fresh Standard map fetches only what
   it needs (S).
4. **What the app says is legal** (a data release beside 0.12.0, about 5 days; ends with the binding diff to you):
   T1140 a water's plain link opens one part's rules without naming it (M, HIGH, on production) · T1406 every
   Classified Water part drawn (M) · T1243 the annual quota beside its row's dated release (S, built) · T1248
   Kinbasket Lake tributaries miss 235 km (S) · T1280 "No document listed" where no licence is needed (S) · T795
   Fraser, Kotcho, Cold Fish lakes read closed all year (S).
Then one review round per lane, the gate, one batch APK. Left for after: everything else in the catalogue.

## Option B — app only; the data waits
Lanes 1 to 3 of A. Lane 4 goes to the next data release. Faster to ship, no binding diff for you this time; T1140
(HIGH) stays on production longer.

## Option C — correctness first
Lane 4 and lane 1 now, as a data release plus a crash patch; the UI lanes start after it ships. Anglers get the
regulation fixes soonest; the UI scope set on 12-03 moves back about a week.

## Next after 0.12.0 (by what they unblock)
- T1155 decides the phone map engine; then T1390-type paint work, T699 / T1324 (map size), T492 if T1376 says so.
- T1177 (the 0.10.0 re-cut audit, L) unblocks T1178 and T1179 (the republished book) and holds T1088 / T1106 / T1118.
- T1333 (the source split, in flight, PR #587) unblocks T1382 and T1383.
- T1046 (Play production access, from 12-07) unblocks T514 (Play links), T1082 (rating prompt), T1129 (OpenStreetMap).
