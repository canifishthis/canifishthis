# T1637 — The test bed's small-map and corridor scenarios fail on both phones, on gzip data as on zstd

Status: OPEN — cause not found: the test's lookups or an app bug on main

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1637 | The test bed's small-map and corridor scenarios fail on both phones, on gzip data as on zstd | OPEN | — | a lane: find whether the scenarios or the app moved, fix that side, rerun both phones on main |

Release: this release
Affects: repo only

Source: the Mac chat's T1445 (#1106) device runs, 2026-12-19. Owner, verbatim: "meanwhile file the ticket for the test
bed failures".

## What fails

Local data server (`pnpm tiles`, :39317), so the feeds (gauges, in-season, DFO) answer 404 on every run: expected.

| scenario | phone | zstd data | gzip data (LATEST r-b533cb47afd5) |
|---|---|---|---|
| `info-pan`: "Coquitlam River → Info: the river's small map on screen" | Android n1_pixel | FAIL: `scrollTo: stream-map-card-map never came on screen between y 720 and 2040` | FAIL, the same |
| `info-pan` (`scenarios-ios/info-pan.mjs:48`) | iPhone n1_iphone_mapbox | FAIL: `the stream map card is not on screen` (+ 3 steps `Cannot read properties of null (reading 'x0')`) | not run |
| `corridors`: z12 online / offline, z8, downloading | Android | FAIL: key rows `[]` at every step; the seed step PASSES (`rings: 1`) | FAIL, the same |
| `corridors-ios` (`scenarios-ios/corridors.mjs:48`) | iPhone | FAIL: `key rows: z12 [] · z8 []`; seed PASSES | not run |
| `route-scroll`: the route map under the Conditions chart | Android | FAIL: not drawn in 90 s (the gauge chart is empty: feeds 404) | not measured (emulator on mobile data) |

Same APK (release, R8, 756b69109) for both Android columns, so the zstd readers are not the cause.

## What the pictures show

- iPhone, Coquitlam River, the Facts view (`runs/ios-2026-12-19T17-09-12/002-…png` in the zstd-readers worktree, gone with it):
  the small map IS drawn, with the route line and the marks 1 and 2-3. The scenario taps `water-view-info` and waits for
  `water-info` (found), then `mapBox()` finds no node: the view is called Facts now; the map card's id may have moved.
- iPhone, Mamquam River, Map tab after `canifishthis://testbed/corridor?state=kept&detail=standard`: the river draws, no
  corridor outline; the Rules map key at z12 has Closed / Its own rules / Region rules only / No access / Fly only / Bait
  ban / Not fishable / Region boundary, and no "Satellite saved" row.

## To find

1. `info-pan` (both phones): which id the Facts small map carries now (`stream-map-card-map` on Android; `mapBox()` on
   iPhone), and since which commit; fix the scenario, or the app if the id was dropped by mistake.
2. Corridors (both phones): whether the kept corridor still draws and puts its key row ("Satellite saved: From x km to y
   km", "zoom in to see it") on a build from main with STAGING data (feeds answer). If not, it is an app bug: its own fix;
   if yes, the scenario's seed or key read moved.
3. Rerun `route-scroll info-pan corridors` on Android and `info-pan corridors-ios` on iPhone against staging; write the pass lines here.
