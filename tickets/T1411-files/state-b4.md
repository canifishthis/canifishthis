# Batch 4 state (b012/4-tiles) — HANDOVER

Updated 16:55 MST 2026-12-08. Taken by: nobody (the first chat handed over; the next chat writes its name here).
Worktree ~/dev/personal/wt-b012-4 (data cloned in from the main checkout, gitignored). NOT pushed yet: one push at PR
time (owner 12-08: one PR; lanes commit locally, never push; merge lanes on this Mac).

## Done on this branch (local)
- T1292 Help zoom line; T1403 items 1-3; T1426 item 5 (seen on iPhone); T1427 swipe + spot dot (+ lift fix 6decf7a74)
- T1458 units (owner: B own step; legal cm first, printed inches kept word for word)
- T1438 z12 + trims T1440/T1441/T1444/T1394 (owner: ship one label point; zoomed-in name = T1469, 0.12.1);
  T1442 stopped (options in ticket)
- T1446+T1447 stable keys + patches (owner: ship in 0.12.0; key table in R2 with the tiles). Review fixes 6decf7a74.
- T1443 forest + T1445 brotli moved to 0.12.1 (owner). Forest code on LOCAL branch b012/4-forest: keep it, push it
  once the queue is quiet. T1468 (forest sharp look) filed.
- First download measured 300 MB (listing.json, docs).
- Full `pnpm -C app check` green at a2751d807 (before the review fixes); review fixes tested + mutation-checked.
- One independent Opus review DONE (findings + what is left in T1446 "Review"). A short second look at 6decf7a74 is owed.

## Data (main checkout, not git)
data/generated/tiles: atlas keyed 58f9ee22e5725ed1.06ae56442ec6 (144.5 MB) + tile_keys.txt/json + tile-keys.bin,
basemap basemap-48cccbd0ef77 (118.5 MB). Release folders: data/release/tiles/58f9ee22e5725ed1.06ae56442ec6,
data/release/basemap/basemap-48cccbd0ef77. Rollbacks: data/generated/tiles-trim-live (unkeyed trims atlas),
data/generated/tiles-z12 (z12 before trims), tiles-z13-live (the old z13).

## Running when handed over (subagents of the first chat; it stays open until they finish)
- Android proof run, worktree ~/dev/personal/wt-b012-4-phone (branch b012/4-phone at 6decf7a74): T1439 same place,
  airplane mode, T1427, T1458, T1446 taps, Runs tab, step 5 pictures (T1075, T1407, T1292, T1380).
  Report -> tickets/T1411-files/report-android.md (uncommitted), pictures in the first chat's scratchpad
  /private/tmp/claude-502/s/090537757410/scratchpad/phone-android/.
- iPhone T1426 items 1, 2, 4 (4 = visit page scrolls into blank space), branch b012/4-scroll, worktree
  ~/dev/personal/wt-b012-4-scroll. Report -> tickets/T1411-files/report-ios-t1426.md. Merge its branch when done.
  If item 4 drags: ship without it, leave it open in T1426 with the cause found so far.

## Left, in order
1. Read both reports; merge b012/4-scroll; fix anything the phones show.
2. iPhone run of the same checks as Android (n1_iphone_mapbox, reinstall only, lock heavy-job-2).
3. feedback-log rows F79, F80, F82, F83, F84, F85 (docs/play-production-access/feedback-log.md): each answered.
4. A short independent look at 6decf7a74 (and the scroll fix); W46 self-check; tickets closed or a reason written.
5. Delete this file (and the reports) in the last commit; push once (`rtk proxy git push -u origin b012/4-tiles`);
   open the PR; `scripts/before_pr.sh --enqueue` (never gh pr merge --auto).
6. Tell the owner when it merges; then batch 6 (tickets/T1411-files/state-b6.md on b012/6-naming, PR #709).

## Traps
- rtk's push filter hides results: rtk proxy git push. Never edit the worktree while a gate runs.
- A failed commit-msg hook leaves the commit uncreated: do NOT `--amend` after it (it amends the previous commit).
- Batch 6's release: --accept-basemap basemap-48cccbd0ef77 (T1448).
- DEPLOY ORDER: keyed data needs app 0.12.0 (MUST_KNOW): never keyed data on prod before 0.12.0 is in both stores.
- Owner looks still noted: T1426 item 5, the Game fish chip icon arrives ~100 ms after the tab switch.
