# T1412 — Open tickets catalogue (2026-12-04), page 2 of 3

## Crashes, updates, push, iOS / Android platform (22) — continued

- T1123 · S · Claude · iPhone may show a useless "New app version" toggle
- T1164 · S · Claude · First patch: low findings of the two 0.10.0 audits
- T1381 · S · Claude · Android: notification shade blocks Done during update download
- T234 · S · both · Push alerts: phone checks of the built alerts — waits on owner phone checks
- T996 · S · both · Test the Apple push service end to end — waits on owner iPhone proof · owner ask
- T1073 · S · both · App update notice only when this phone can install it — waits on phone proof · owner ask
- T1092 · S · Claude · Web: "Database deleted" arrives as a crash report · owner ask
- T1148 · S · Claude · Satellite tiles likely cached on phone: check, fix words
- T1163 · S · owner · iPhone: 12-step check for each TestFlight build — unblocks App Store submit; waits on owner
  iPhone 12-step run · owner ask
- T1282 · S · Claude · Crash-reports setting swallows an unreadable store
- T1365 · S · Claude · Four new web JS crash kinds — waits on 7-day watch
- T1374 · S · Claude · "Wrong magic number for PMTiles archive" crash climbing — waits on owner/worker /crashes read
- T1375 · S · Claude · Two new crash kinds: map worker load, database error — waits on owner/worker /crashes read
- T360 · M · Claude · App memory footprint — waits on phone proof
- T595 · M · both · Error reports that are not defects stop arriving as errors — waits on owner runs /crashes with
  RUN_TOKEN · owner ask
- T739 · M · both · Push wake-ups so alerts arrive on time — waits on owner iPhone proof
- T1110 · M · both · Notifications are off after install: ask on first load — waits on owner answer · owner ask
- T1124 · M · both · Push token while permitted: leftovers — waits on owner answer · owner ask
- T726 · L · both · iOS: safe areas, back swipe, dark mode, text size, screens — waits on phone proof; owner answer ·
  owner ask
- T1261 · L · both · Android: edge-to-edge, large screens, 16 KB pages (Play) — waits on owner picks look for large
  screens · owner ask

## Data sources, gauges, names, stocking, depth (25)

- T635 · M · both · Find fishways and government fish facilities
- T678 · M · Claude · Tidal in the build: one decision, made once
- T1065 · M · Claude · T1047 follow-ups: moved, level-only and too-recent gauges
- T178 · S · Claude · Re-score CLEVER vs COFFEE once the run archive is big enough
- T561 · S · Claude · Static layers: real source dates, OSM fetch checks — waits on release
- T593 · S · owner · Keep DFO heading bytes verbatim in the scrape — waits on T549
- T633 · S · both · Gauge feed: follow-ups from T550, T557, T585 — waits on release · owner ask
- T932 · S · Claude · Audit the stocking-sourced name variants — waits on T200 name review
- T1089 · S · both · Build-assets bucket is over R2's 10 GB free tier — waits on compressed pins built; owner confirms
  delete · owner ask
- T1190 · S · Claude · Synopsis PDF text from what is visibly rendered
- T1255 · S · both · Hetts Creek: OSM and FWA draw it in different places — waits on owner answer · owner ask
- T602 · M · Claude · Tidy data layout: fetched, curated, built, released
- T930 · M · both · First Nations names in search — waits on owner answer
- T1254 · M · both · Port Moody: tidal waters need a better cut to shore — waits on owner answer · owner ask
- T1256 · M · Claude · Name candidates: short list, fixed miner, re-mine
- T1296 · M · both · Depth: every chart ships and the Info map shows them — waits on release; owner phone look
- T1329 · M · both · Review the name variants from T1332 sources with the owner — waits on owner answer · owner ask
- T1333 · M · both · Split the big GeoPackage: one file per source and licence — unblocks T1382, T1388, T1392 · owner
  ask
- T1352 · M · both · Depth: a deep spot drawn one colour too shallow — waits on release
- T1382 · M · Claude · Move loose data/source files into publisher folders — waits on T1333 step 6
- T1383 · M · Claude · One rule for how source files arrive
- T200 · L · both · Stocked lakes: feed the prepared Stocked mode — waits on owner answer · owner ask
- T1129 · L · both · Give back to OpenStreetMap: missing streams and names — waits on owner answer
- T1150 · L · both · City streams that drain to the sea filed under wrong river — waits on owner answer · owner ask
- T1191 · XL · both · Naming model: one part_place fact, one composer — waits on release

## Release, store, web and search engines (31)

- T914 · L · Claude · Web start: break up the first script and screen build
- T240 · S · both · Production launch checklist
- T404 · S · owner · One switch to production and the prod release runbook — waits on owner adds PROD_R2 secrets ·
  owner ask
- T514 · S · Claude · Share page "Open in the app" links the Play listing — waits on Play listing public
- T1014 · S · both · Play update check reads the wrong file on production phones — waits on owner copy to prod R2 ·
  owner ask
- T1016 · S · Claude · Web: an old open tab gets 404 after a release — waits on release
- T1046 · S · owner · Play production access: closed-test record and feedback log — unblocks Play production launch;
  waits on owner Play Console; date 2026-12-07 · owner ask
- T1072 · S · owner · Better store screenshots and marketing content — unblocks Play launch listing; waits on owner
  uploads · owner ask
- T1104 · S · Claude · Web: salmon prefetch asks a refused slice up to 4 times
- T1114 · S · Claude · App Store page prints listing words from one source
- T1122 · S · owner · Store data forms match the privacy page — unblocks Play production application; waits on owner
  reads Data safety form · owner ask
- T1131 · S · both · Store pictures made by a hand-started workflow — unblocks Play launch pictures; waits on Linux
  render proof run
- T1152 · S · both · Site tells search engines and AI what the app is — waits on owner reads proposed words · owner
  ask
- T1153 · S · Claude · Phone web app offers the store app — waits on both store apps public · owner ask
- T1161 · S · Claude · Release run keeps Mac awake and records stage times
- T1330 · S · both · Data update applied by restart; remove live-swap code — waits on phone proof
- T1351 · S · both · The 0.11.0 staging data release: water facts and depth — waits on owner phone checks; production
  data run
- T495 · M · both · Play closed testing on production, good enough for first use
- T1009 · M · both · Android: raise Play's code optimization score (R8) — waits on owner reads Play Console
- T1011 · M · both · Website pages for big waters (Columbia, Kootenay, ...) — waits on owner Search Console data ·
  owner ask
- T1064 · M · Claude · T1016 follow-ups: release pointer and web asset check
- T1071 · M · owner · iOS App Store full release: forms and compliance — unblocks iOS App Store release; waits on
  owner submit; T996 push proof · owner ask
- T1159 · M · Claude · One owner pack before the cut — unblocks release speed
- T1173 · M · both · Search Console: duplicate and redirect pages not indexed — waits on owner Search Console exports
  · owner ask
- T1271 · M · both · First-visit speed-ups: compression, fonts, brotli or zstd — waits on owner picks A-B on item 2
  and fonts · owner ask
- T1276 · M · Claude · Tiles compatibility must name the calm-channel vintage — unblocks data-only release
- T1132 · L · both · In-app performance monitor, privacy words, store forms — unblocks store forms; waits on owner
  answer · owner ask
- T1133 · L · both · Releases built by GitHub, then uploaded from there — unblocks production by click; waits on T1160
  identity; plan page
- T1165 · L · Claude · Delivery strategy: data, web and native trains — unblocks T1159, T1133 · owner ask
- T1169 · L · both · Security review: sign release manifest, checksum web data — waits on T1160 for key scoping
- T1331 · L · Claude · Updates follow the release live, no restart — waits on T1330 shipped; owner word

## Build, CI, tests, tooling (39)

- T463 · S · owner · Deep code review of the branch before production — waits on owner runs /code-review ultra
- T603 · S · Claude · Emulator test bed covers saved spots and two-days line — waits on release
- T1041 · S · owner · Red CI run or review finding should cost less time — waits on owner answer · owner ask
- T1057 · S · Claude · pipeline reports lists 40 old items as new
- T1112 · S · Claude · A fresh worktree cannot pass the pre-push hook — unblocks every new lane; T1227
- T1136 · S · Claude · Size budgets with under 5% headroom
- T1141 · S · Claude · Dependabot and code scanning: how PRs and alerts are handled
- T1143 · S · both · Repo Contributors list: write-up — waits on owner decides after write-up · owner ask
- T1147 · S · Claude · Release candidates: two review finds left
- T1170 · S · both · Pinned MapLibre Android library kept as a stored build — unblocks T1133; waits on owner GitHub
  Release publish
- T1174 · S · Claude · Upgrade vitest 3 to 4
- T1226 · S · Claude · Side build with --no-tiles hands over an empty tiles folder
- T1228 · S · both · Two markdown line budgets make docs PRs conflict — waits on owner pick
- T1230 · S · Claude · constraints.txt pins pymupdf but not what it pulls in
- T1253 · S · Claude · Small-area atlas build fails: areas.json disagrees
- T1308 · S · both · Open tickets get their own line budget — waits on owner picks ticket room
- T1339 · S · Claude · Catch before the PR what the first before_pr found late
- T1373 · S · owner · Ticket close-out 2026-12-03 — waits on phone proof · owner ask
- T1388 · S · both · Prove the full build on GitHub without building there — waits on owner pick after exploration ·
  owner ask
- T1393 · S · Claude · A failed build check keeps the build and asks to go on
- T560 · M · Claude · One home for shared helpers
- T667 · M · Claude · Tests that grow with the app: fewer hand updates
