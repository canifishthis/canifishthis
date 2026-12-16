# 0.12.0 rc.6 — chat C7 restart page (took over from C6, `release-0-12-0-rc5-chat-c6.md`; started 2026-12-15)

Job: ship v0.12.0-rc.6 (build 59) to Play internal + TestFlight internal, with one full staging data build.
Owner: "All data changes in rc6 but it isn't a rush doesn't need to be done tonight"; "leave it off external for now
untill we finish rcs for 0.12" (never run testflight-distribute.mjs).

## Scope (storage chat "Storage savings build T1584–T1591" confirmed)
Picks, stacked in main's order onto release/0.12.0, merged by hand on green `ci ok`, in this order:
#972 (T1591 #950) · #973 (T1443 #944) · #974 (T1585 #961) · #975 (T1587 loader #965) · #976 (T1584 #951) ·
#977 (T1581 #947: not on the first list; #967 needs it, storage chat confirmed) · #978 (T1584 sweep #967) ·
#979 (T1586 roads #962) · #980 (T1587 fonts #968) · #981 (T1586 water #969).
Still to pick: #966 (atlas b+e; fixed, re-queued on main) and T1590 (not built; rc.6 WAITS for it, owner "in rc.6,
not rushed"). Out: T1593 (not done).
Pick conflicts: ticket files (main's side, + tickets/ids claims from main); #951 scenarios/index.mjs (release list +
t1584Proof); #947 three T1576 test-bed storage files left out. Script: scratchpad picks.sh (stacked branches).

## Progress
- All ten picks #972-#981 MERGED to release/0.12.0 (head cb528e95d). #982 (T1598 finding) merged 188e2e8eb.
- Waiting: #966 (re-queued after a ticket conflict, cc64138e5) and #984 (T1590, carries #983; head 46f8f2fe6; W69
  reviewed). Native change (bg-download TailMove.kt): rc needs a native build.
- T1590 NOT verified (for the rc device pass): a real phone claim (rename vs emulator copy), iOS, a kill during a
  claim on a device, an emulator run after the review fixes. Emulator peak 830.8 -> 711.0 MB; first update over 0.12.0
  760.5 MB once. Trade-off: one shared file per unchanged sha (damage hits the rollback set too).

## Data build (release hold ON since ~18:45, main checkout on release/0.12.0)
- All scope on release (head caf147e5a): + #986 (#983), #987 (#966), #988 (#984).
- Rehearsal: 1 stop, atlas NEEDS REBUILDING (T1474 code: build.py, regions.py, border.py, curated.py). Owner 12-13
  (T1474 ## Owner): the T1474 data rebuild comes "after rc3 in 0.12.0 ... before release to prod" -> in rc.6.
- Running: `scripts/heavy.sh atlas-rc6 50 -- pipeline build --atlas` (side `_next`; log scratchpad atlas-next.log).
  Next: build_parity.py vs live, `pipeline build --promote`, then `pipeline release --staging`. The binding diff WILL
  stop on T1474's moves: check them against T1474's list (Cheslatta, Rainbow, Liard lines, West Road Region 5 only),
  accept only if each is meant.

- Atlas promoted (full_next -> full; full.prev kept). Candidate r-133751c05352 built (32 min).
- Classified pins re-cut (same lengths, more sections): 0b98ff228 on release.
- Binding diff: 48 stretches, 17 boundary waters (answers_diff owner.md in scratchpad). Owner 2026-12-15: "Accept,
  check on rc (Recommended)" -> accepted; the 17 waters go on his phone-check list (before prod). T1474 ticket #989.
- Running: `pipeline release --staging --accept-diff .../r-133751c05352/binding_diff.json` (release3.log).

## T1598 (0-byte font stubs)
Likely cause: the 12-04 bare `adb emu kill` (T1450's emu-stop.sh header); app install sha-checks every asset. Finding
in #982 (merged). Not a blocker. rc.6 check: new map-assets folder on n1_pixel_mapbox has no 0-byte file.

## Next
1. (done) 2. Pick #966 + T1590 when their shas come. 3. "release hold on".
4. `pipeline release --staging` through heavy.sh, then `make rc` (FROM=<step> to resume). 5. versionCode commit,
merge-back PR, main checkout back on main, "release hold over". 6. Owner: notes, phone-check list, non-phone steps.

Worktrees: ../wt-rc6-trial (pick branches), ../wt-t1598 (#982), ../wt-notes-c7.

## 2026-12-15 evening: rc.6 SHIPPED

- First candidate r-133751c05352 stopped at follows: 15 failures, all T1474 leftovers. Fixed in #990 (main, merged after a
  second review; review found an inward snap collapsing a short straddle, fixed in the same PR) + pick #991:
  a straddle end within 100 m of a boundary/lake edge/line end runs to it (outward only); MU cuts named "MU x boundary";
  reach invariant test walks edges only. Side atlas rebuilt + promoted (--accept-boundary-loss: 28 straddle cuts, 4 MU ids).
- Tiles had to be rebuilt with --keys-parent data/release/tiles/deb54c0d7e11b146.d546f3356598/tile_keys.txt.gz (the auto
  parent was the dropped candidate's table).
- Final data r-b533cb47afd5 (LATEST, staging, tags data/r-b533cb47afd5 + v0.12.0-rc.6 at 3d8405e8d). Binding diff 516 rules;
  vs the accepted candidate only Canimred Creek + Similkameen River answers moved (straddle grew to the nearby cut).
- make rc: build 59 on Play internal + TestFlight internal (no External). Speed report: pan.private.z12.p95 +10.6 %,
  cond.coquitlam.first +15.1 % (over the 10 % margin) — attached to the GitHub release.
- versionCode commit pushed; merge-back #994 (main merged in; #993 closed); main checkout on main; hold over sent.
- Open: #994 to merge; remove ../wt-mergeback after; T1598 step 2, T1593, T1594, T1595; review point 2 of #990 (cuts placed in
  the same call are not in `ends`: two units' ends 5-100 m apart still cut — pre-existing gap).

## 2026-12-16: owner phone checks on build 59 (Android, Play internal)

Owner's answers, verbatim choices:
- Version + first start: "Both fine (Recommended)" — Build 59, rc.6, nothing saved missing.
- Map (forest E, labels): "Looks right (Recommended)".
- Boundary waters (Talchako names the Atnarko; Canimred both regions): "Both right (Recommended)".
- Storage (remove a satellite area frees space at once): "Space freed (Recommended)".
Not yet: iOS (TestFlight), T1590 kill-during-claim, T1598 font-file check on n1_pixel_mapbox.

## 2026-12-16: HANDOVER to the 1.0.0 prod chat

Owner, verbatim: "i think the app seems good could we just get ready for prod releasE?" then "bump 0.12 to 1.0.0 and make
sure it is a prod build with prod data we need to do prod data release and prod webapp release" then "maybe this is for a
new chat?"

State (C7, 2026-12-16 03:25 MST):
- rc.6 = commit 3d8405e8d (tag v0.12.0-rc.6), data r-b533cb47afd5 (LATEST, on staging), build 59 on Play internal +
  TestFlight internal. Owner's Android phone checks all passed (above). iOS not phone-checked.
- Merge-back #994 (release/0.12.0 + main): CI green (32), NOT merged. Worktree ../wt-mergeback is its branch; remove after.
- Prod rehearsal: `pipeline release --prod r-b533cb47afd5 --dry-run`: staging serves ok; WOULD STOP: no final tag.
  `FEEDS_URL=https://feeds.canifishthis.ca deploy/prod/upload.sh r-b533cb47afd5 --bucket bc-fishing-regulations-staging
  --dry-run`: walks, then "prune REFUSED: release/tiles/patches/atlas-deb54c0d7e11b146.16c39578ec8b-deb54c0d7e11b146.d546f3356598.patch,
  named by r-cfb8e97ccdb7's manifest, is not in the bucket" (rc 1; on staging; read before the real upload).
- Not decided (ask the owner): how 1.0.0 is made: a 1.0.0 rc cut from release/0.12.0 (only the version changing, so the data
  r-b533cb47afd5 and the phone checks carry), or `pipeline release --cut 1.0.0` from main (takes everything merged since,
  e.g. #992). Either way a 1.0.0 rc needs new store builds (versionName 1.0.0) and a final v1.0.0 before
  `--prod` (the prod data step refuses without v<x.y.z> at the newest rc).
- Prod steps are the owner's (runbook docs/runbooks/release-by-hand.md Step 7): data, site, feeds worker, Play
  production / App Store. Claude: rehearsals, the web build (Step 7 item 6), smoke, store shots.
- Open: T1598 step 2, T1593, T1594, T1595; #990 review point 2 (two units' cuts 5-100 m apart, pre-existing).
