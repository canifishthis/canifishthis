# 0.12.0 rc.5 — chat C6 restart page (took over from C5, `release-0-12-0-rc3-chat-c5.md`; written 2026-12-15 ~02:00 PT)

## State now (verify: `git fetch --tags`, `git log origin/release/0.12.0`, `gh pr list`)
- **v0.12.0-rc.5** (annotated, pushed) on `6618704c0`, app-only on data r-cfb8e97ccdb7, tagged BY HAND (C5's step 4).
  release/0.12.0 at `6d0317333` (pushed): + versionCode 58 commit `11ae9abbd`, + feedback-log Fixed in (F89/T1419).
- **Build 58** both stores: Play internal (completed, "what to test" notes sent), TestFlight internal (uploaded, notes
  sent, NOT in the External group: `node deploy/staging/testflight-distribute.mjs --version 0.12.0 --build 58`).
- Staging site deployed by rc.5 (site-all.sh). Its first smoke FAILED right after the 45,789-file upload (phone map
  never painted in 120 s); a rerun minutes later passed 22/22 (`node app/tools/smoke-staging.mjs`). Then
  `make rc FROM=claim`. Cause not proven (likely propagation). Speed report on GitHub release v0.12.0-rc.5: nothing
  >10 % slower than rc.2.
- Main checkout: on main. Release hold: OVER (sent ~01:35 to every chat).

## rc.5 items (main PR → pick PR)
T1579/T1580 #935 → #940 · T1577/T1578 #946 → #952 (T1577 no code: rc.3 lacked T1570) · T1592 #949 → #953.
Picks conflicted only on `app/tools/testbed/scenarios/index.mjs` (main has T1576's storage scenarios): release list +
the new scenario.

## Open, in flight
- **#957** merge-back (release/0.12.0 merged into `chore/merge-back-rc5` off main; #956 direct PR conflicted, closed).
  12 conflicts were picks main moved past: main's side kept. Net to main: versionCode 58, rc.3 fixture re-cut, feedback log.
- **#910** rebased on main (test_rc conflict: both `speed-cond` and `dataworker` kept), test_rc + test_release_command
  217/217, enqueued.
- **#959** T1592 DONE + new **T1593**: sweep after the fix: 46 of 12,147 streams still throw in corridorShape, 441 fail at
  the line read (sweep or app: unchecked). rc.4 HANGS on Burbridge Creek (old code > 2 h); fixed in rc.5. For rc.6.
- **T1574** in `../wt-t1574` (branch test/T1574-before-stamps, uncommitted): BEFORE_STAMPS + helper → `VEDDER_515_DISPLAY`
  constant. reads.release 12/12 on r-cfb8e97ccdb7; inputs T09 skipped until #957 brings the re-cut fixtures: after #957
  merges, rebase, rerun with `data/release` symlinked in, commit, ticket row, PR.

## rc.6 (owner: "All data changes in rc6 but it isn't a rush doesn't need to be done tonight"; decisions page #942)
Forest T1443 option E merged #944 `743e68c7b` (basemap rebuild needed in the data build, 118.5 → 89.7 MB). Storage
savings T1584–T1591 from the "Storage savings T1584–T1591 for rc.6" chat (page `storage-savings-build.md`): #950 merged
(T1591), #951 T1584 app, T1585/T1586 tiles, T1588 format change (app+data together). Plus T1593. rc.6 needs a NEW data
build: `python -m pipeline release --staging` (rule 62), not a hand tag.

## Cleanup left
Worktrees: ../wt-rc5-scope, ../wt-rc5-pick2, ../wt-rc5-pick3, ../wt-t1592 (holds sweep temp files, untracked),
../wt-merge-back, ../wt-910, ../wt-t1593, ../wt-t1574: remove once their PRs merge.

## Final state (C6, 2026-12-15)

- Merge-back #957 merged (623e63c81). #910 merged (4c1906e20; rc.py helper renamed paths_changed). T1574 #960 merged (01b4092d9).
- All C6 worktrees removed. Nothing of C6 open.
- Next: a new chat takes rc.6 (forest T1443 basemap rebuild, storage savings T1584-T1591, T1593, one full `pipeline release --staging` data build). No rush (owner).
- Storage chat (2026-12-15) reports: #955 merged 0425767f3 (T1588/T1589 docs; T1589 owner-parked). #961 merged 80c709c8d (T1585 atlas tiles: `name` off stream/lake/wetland -0.79 MB; rule book flate 9 + paths 0.1 pt -1.14 MB; needs a data build). Owner picked T1587 look cuts; build lanes running (atlas b+e, basemap c+f+g on #962 with an app style change for f, coho loader + glyphs). #951 (T1584 app) still in device proof. Ask that chat before starting the rc.6 data build.
- Storage chat update 2 (2026-12-15): merged #951 b91474299 (T1584 app: Mapbox no tile cache + one-time map_data clear, rule-book copy deleted on close, run timing gzipped, GIF/WebP decoders off; device proof 8/8), #965 045ce9f33 (T1587 i: coho loader sheets snapped, -2.63 MB app), #964 c411acd7c (T1587 docs). Coming: #966 (atlas b+e, data), #962 (basemap c+f+g, data + app style for f), a T1586 water PR (data), a glyph PR (data, map assets), #967 (T1584 step 2 app sweep, in W69 review). T1590 not started; storage chat will say if it misses rc.6.
- Storage chat update 3 (2026-12-15): merged #962 c9ed723e7 (T1585 item 2 + T1587 c/f/g basemap: 89.72 -> 73.57 MB on forest E; app style background = each theme's earth fill; needs the data build), #967 32e452ccb (T1584 step 2: one-time satellite-leftover sweep at launch, mark satellite-swept.txt; W69 reviewed). Enqueued: #966 (atlas b+e), #968 (map fonts 13 ranges), #969 (T1586 basemap water under the atlas, -2.94 MB).
- rc.6 scope per storage chat: app = #951, #965, #967, #962's style; data = #961, #962, #966, #968, #969 (+ forest #944, T1591 #950, T1592). T1590 not started, likely misses rc.6. Confirm #966/#968/#969 merged before the data build.
- Storage chat update 4 (2026-12-15, that chat closing; a new storage chat continues): merged #968 a9daf607f (T1587 h map fonts, 13 glyph ranges, -8.09 MB on the phone; data), #969 78c94bae4 (T1586 basemap water under the atlas, -2.94 MB; data). Still enqueued: #966 (atlas b+e); the new storage chat sends its sha. T1590 not started.
- New storage chat (2026-12-15): #966 (T1587 atlas b+e, -7.57 MB) still queued, sha to follow. New ticket T1598 (0-byte map font stubs on n1_pixel_mapbox, cause unknown), #970 ticket only: check before rc.6 ships fonts. T1590 (update peak) now planned for rc.6, not built yet.
- Owner 2026-12-15 on TestFlight External: "leave it off external for now untill we finish rcs for 0.12". Do not run testflight-distribute.mjs for any 0.12.0 rc.
