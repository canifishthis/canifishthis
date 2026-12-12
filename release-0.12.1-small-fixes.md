# 0.12.1 small fixes chat: restart page (started 2026-12-11 22:50 MST)

First read the UI build chat's page (`git show origin/notes:release-0.12.1-ui-build.md`, night section), AGENTS.md
(18, 34c, 34d, W46-W49, W69); load the ui-change skill.

## Scope (owner 12-11: "yes to other small stuff"; no new question unless a new look comes up)
T1481 T1484 T1485 T1486 T1487 T1491 T1499 T1471 T1500 T1506; UI-build follow-ups (b) waterPlace.ts global,
(c) MapCredits/trace literals, (d) B.C. SYNOPSIS badge width, (f) iOS add-spot Next under the keyboard.

## Rules for this chat
- Lands on web MapLibre + phone Mapbox (corridors/spots/Parking phone-only).
- Stay off #846's files (imagery.ts, native/corridorStyle.ts, WaterMapView, LayersSheet, corridors.test.ts);
  message the 0.12.1 UI chat first if one is needed. #837 / #847 also open (corridor files, MapCredits.tsx).
- Emulator slot 3 (n1_pixel_mapbox) shared with the UI chat's satellite lane: wait, never take.
- Few PRs; one review at the end only if large/sensitive; merge with scripts/before_pr.sh --enqueue.
- When done: tell the 0.12.1 UI chat (it cuts the internal rc).

## State
- 22:50 worktree ~/dev/personal/wt-0121-small, branch fix/0121-small-fixes (from main f4e9c315a).
- T1481: sweep already done (T1481-files/sweep.md), finds filed; only needs closing.
- T1506: step 3 shipped in #843; left: cold first map draw (4-7 s) + no-shift capture.
- Lanes (ui agents, sonnet, own worktrees, one PR each, not enqueued):
  A wt-0121-small-a fix/0121-small-screens: T1485 T1486 T1487 T1499 (d) (f).
  B wt-0121-small-b fix/0121-small-map: T1491 T1471 T1484 (no WaterMapView edit) (b).
- Mine on fix/0121-small-fixes: T1481 closed; T1500 56 px ring squares split nearer-wins (StretchRings not in #837/#846);
  (c) opacity.here.ring token + MapCredits sizes in GEOMETRY (#847 merged). Left: T1500 phone drag proof,
  T1506 cold first map draw (measure on slot 4 after the lanes).
- 23:05 probe stamps (map mounted/style/frame/idle, test bed only) committed; run queued on slot 4
  (HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock, n1_pixel_b): facts-open x2 + corridor-save, out scratchpad/phone/r1.
- 00:05 run done: T1500 drag PASS (picture in ticket, DONE). T1506 cold gap ~1.4 s is before the map mounts (first
  Mapbox view), not tiles; recorded, ticket stays OPEN. corridor-save steps 5-10 failed: the kept row is on screen at the
  bottom of Offline maps, test did not find "Kept on this device" (scroll; not ours, tell the UI chat).
  PR #849 (mine) enqueued, no review (small). Waiting: lanes A and B PRs; then enqueue each, tell the UI chat.
- 00:52 #849 MERGED (T508 probe fix added). Lane A #850 (T1485-7, T1499, badge, iOS add-spot) rebased (index.mjs union
  with t1541Shots), hashes remapped, enqueued. Lane B #852 (T1471, T1484, T1491 no change, waterPlace) + review fixes
  (web tags re-placed on scale move, scaleLabelWidth shared, no bottom term at height 0) pushed; rebase after #850
  merges (index.mjs union small0121a + smallB), then enqueue. One review done (Sonnet, no blockers).
  Open, not in scope: T1471 marks ~15 dp vs 18 dp (empirical 1.54 at density 2.625); T1484 ring on the scale on a short
  web map needs WaterMapView (UI chat's). Then message the 0.12.1 UI chat: done; corridor-save "Kept" scroll miss.
- 01:43 DONE: #849 #850 #852 all MERGED. UI chat told (rc is theirs). Open: T1506 cold map (warm engine idea), T1471 15 vs 18 dp, T1484 ring on scale (WaterMapView, UI chat), T1485-7/T1499 IN REVIEW (owner look).
