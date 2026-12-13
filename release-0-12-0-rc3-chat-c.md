# 0.12.0-rc.3 chat C — restart page 1 (2026-12-13)

Release: next internal build v0.12.0-rc.3 (0.12.0 never went to prod; prod is the owner's). "0.12.1" tickets ride in it.
Started from chat A (page release-0-12-0-rc3-ui-chat-a.md). Chat B's page: release-0-12-0-rc3-ui-batch-b.md.

## Who owns what
- Chat A KEEPS T1545 (pick on the map → save window, unnamed streams get a Map tab; wt-t1545, feat/T1545-pick-tap-card,
  not pushed yet). Do not touch wt-t1545 or its files (ui-native/src/corridors/*, pickWait*, usePickSave*, route.ts reach views,
  WaterMapView/useWaterMap) until it merges. Chat A queues it, then is done.
- Chat B: all PRs merged (#873-#876); it still owes the owner licence-line pictures for the other rows.
- THIS chat: the items below.

## Merged so far for rc.3
#864 (T1546/T1547), #873-#876 (T1548, T1551-T1558; T1550 kept → T1559 later), #878 (T1506 Facts window; PARTIAL until the
owner checks on his phone).

## To do (in order)
1. T1474, T1477, T1478, T1516: filed for 0.12.1, never built. Read each ticket's ## Owner. Build what is approved (T1516 and
   any look change: ui lane, AGENTS 34c/34d, pictures to the owner). If one is big or unclear, ask the owner whether it waits
   for 0.12.2 (dialog, whole options).
2. Ticket status sweep: ~40 tickets (T1365-T1558) still say IN PROGRESS / IN REVIEW "left: second review / merge" though
   their PRs merged. For each: find the merging PR (`git log origin/main --grep=T####`), set Status to what is really left
   (usually the owner's phone check → IN REVIEW with "owner: see ## Owner"), or DONE when nothing is. One PR; ledger.mjs green.
   List for the owner the ones that need his phone check in rc.3.
3. T1549 (corridor download stays in the save window with a progress bar): starts ONLY after T1545 merges (same files).
   Owner widened the scope 12-13 (ticket ## Owner, PR #879): download continues with the app closed + shows in the
   notification shade; free-space bar with the selection's size marked; limits are Mapbox's real ones (SDK estimate /
   tile-region limits, read the docs first), warn near them, never start past them.
   ui lane (Sonnet), Pixel n1_pixel_mapbox + iPhone n1_iphone_mapbox proof, one review round, PR, enqueue.
4. T1386 (Mapbox MAU guard) leftovers: emulator proof of the paused map at step 3 (one heavy.sh job); the owner signs the
   privacy page section "Counting map users" + store data-safety (ask him). Token-deletion case is a known gap (pull step 3 first).
5. Cut rc.3: staging + Play internal + TestFlight internal (allowed; prod is the owner's). Release notes list what changed and
   the owner's phone-check list.

## Lessons from chat A/B
- Only ONE iOS job at a time machine-wide (simulator shared; collisions = IOSDriverTimeout / 0 tests / SpringBoard crash;
  fix = simctl shutdown + next boot; never erase/uninstall).
- SCENARIOS line in app/tools/testbed/scenarios/index.mjs conflicts on every merge: take the UNION.
- before_pr.sh --enqueue refuses a PR that conflicts with main: merge origin/main, full check, push, rerun.
- Web shots: scripts/app-dev.sh needs the main checkout's tiles/release data (not a worktree).
