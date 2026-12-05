# T1409 — The 0.12.0 plan the owner picked (2026-12-04)

The owner's words (T1409 `## Owner`): "we want all the small app only stuff but also we want the offline satellite
stuff too ... then later we can do correctness since that eats tokens so it can be a later data release"; "the go
nogo was decided we are doing mapbox on app"; the easy bundles "into 0.12". The open tickets are in
`catalogue-1.md` … `-3.md`. Sizes: S under half a day, M one to two days, L up to a week.

70 tickets. After 0.12.0 about 150 stay open, most of them the regulation fixes and the bigger work below.

## How it runs
- 3-4 disjoint lanes at a time, one review round each, then the gate and one batch build (AGENTS, credit rules).
- UI lanes run as the `ui` agent type and prove the change on both map engines (AGENTS 34c).
- Owner steps first: the T1378 pick (satellite on every map: one whole-options question) and the Mapbox account
  and restricted token (T1155, steps handed to him when T1154 is ready).

## Lane 1 — Crashes and safety (10) and the flaky tests (2)
T1374 PMTiles "wrong magic number" crash still climbing (read the platform split first) · T1375 two new crash kinds
(S) · T1060 an error boundary for every screen · T1092 "Database deleted by request" reported as a crash · T1093
location settings error · T1123 the old iPhone notification toggle text · T1164 the low findings of the 0.10.0 audits ·
T1282 the crash-reports setting swallows an unreadable store · T1381 the update download behind the notification
shade · T1148 satellite tiles kept on the phone vs the privacy page words. Flaky tests: T1300 (the 0.10.0 cut) and
T1265 (the review-tool fork crash and memory).

## Lane 2 — Small UI (14, `ui` agent)
T1377 keyboard over search results (S) · T1379 the tapped forecast day shows it is picked · T1380 glossary buttons and
Sources words (S) · T1407 the "more than one water" sheet words · T1075 the Gear line on lakes · T1100 open-source
notices in Sources · T1111 More refreshes by pulling down · T1292 Help clean-up · T552 run timing and forecast checks
· T797 printed rules the page never shows · T1403 text sizes from tokens, depth lines follow the units (M) · T1303
map tab colour follows faster · T883 one readable "How this was decided" · T1408 more map room on Conditions (S, PR
#586).

## Lane 3 — Satellite on Mapbox (5) and map speed (6)
Satellite: T1154 the engine seam and imagery provider · T1155 Mapbox on the phone apps with the offline corridors ·
T79 the imagery corridor · T1378 satellite on every map (M, after the owner's pick) · T1386 Mapbox usage warnings
through the feeds worker. Speed: T1376 pan lag, measured on Mapbox first · T1266 the web map ignores a first tap on
a slow line · T1264 the map comes back to the same spot · T1091 a fresh Standard map fetches only what it needs (with
T1104's refused-slice retry) · T733 the Run timing tab switch · T1363 the canal highlight on Info.

## Lane 4 — Tooling, feeds worker, web and release (28, in two waves)
- Tooling small (11): T1112 fresh worktree setup in one step · T1136 size budgets under 5% headroom · T1141
  Dependabot and code scanning handling · T1147 two rc review finds · T1174 vitest 3 to 4 · T1226 `--no-tiles` side
  build · T1230 pymupdf's own pins · T1253 the bbox atlas build check · T1339 catch T1337's late gate failure early ·
  T1393 a failed build check throws the build away · T1074 AGENTS rule 28 vs the layer sources.
- Feeds worker (5): T1066 two hidden failures · T1130 counts only HTTP 204 · T1166 a synopsis feed · T1353 notices
  already dated · T558 its rest (outside heartbeat, app outbox, Reports tab, report locator).
- Web and release (6): T1104 (folds into T1091 if lane 3 takes it) · T1114 its rest (guard test, notes size, old drafts)
  · T1161 its rest (stage times, AGENTS line, battery, disk preflight) · T1064 release pointer and web asset check ·
  T1276 tiles name the calm-channel vintage · T240 its one left step (production in the two feeds workflows, T404).
- Tooling medium (6): T1103 item id kinds from one source · T1135 its rest (side-release command, nag, rehearsal) ·
  T1144 its rest (paths filter, gate workflow, deletion list, AGENTS note) · T1193 its rest (`parents[4]` roots,
  `build_tidal_boundary.py`) · T560 items 1, 4, 7, 8 · T667 slice 8 step 4.

## Closed by the 0.12.0 phone pass (5)
T1073 (the update notice; the TestFlight detection piece is built first) · T1196 · T1338 · T1354 · T1317.

## Later: a data release for the regulation fixes
T1140 a water's plain link opens one part's rules (HIGH, on production) · T1406 every Classified Water part drawn ·
T1243 annual quota beside its dated release (built) · T1248 Kinbasket tributaries · T1280 "No document listed" · T795
three lakes read closed all year; then T1177 (the 0.10.0 re-cut audit) and what it unblocks (T1178, T1179).

## After 0.12.0 (by what they unblock)
- T1333 (the source split, PR #587) unblocks T1382 and T1383.
- T1046 (Play production access, from 12-07) unblocks T514 (Play links), T1082 (rating prompt), T1129 (OpenStreetMap).
- T1376's numbers decide T492 (GPU stream colours) and T699 (tile size).
