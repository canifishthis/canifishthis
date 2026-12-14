# 0.12.0-rc.3 chat C — restart page 2 (2026-12-13)

Release: next internal build v0.12.0-rc.3 (0.12.0 never went to prod; prod is the owner's). "0.12.1" tickets ride in it.
Started from chat A (page release-0-12-0-rc3-ui-chat-a.md). Chat B's page: release-0-12-0-rc3-ui-batch-b.md.

## Who owns what
- Chat A KEEPS T1545 (pick on the map → save window, unnamed streams get a Map tab; wt-t1545, feat/T1545-pick-tap-card,
  not pushed yet). Do not touch wt-t1545 or its files (ui-native/src/corridors/*, pickWait*, usePickSave*, route.ts reach views,
  WaterMapView/useWaterMap) until it merges. Chat A queues it, then is done.
- Chat B: all PRs merged (#873-#876); it still owes the owner licence-line pictures for the other rows.
- THIS chat: the items below.

## T1545 (chat A): PR #887 ENQUEUED 2026-12-13 (check13 rc=0). T1549 may start once it merges.
Also file a small ticket: the water Map tab's download button covers the "i" credits button (named waters too; seen
in wt-t1545 runs 2026-12-13T20-50-23 shot 9). Owner checks on phone: T1545 pick named + unnamed.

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

## Progress (page 2, 2026-12-13)
- T1474: owner 12-13 "find data issue and fix the other items that dont need new data then rc3 will have non data change
  tickets and then after rc3 in 0.12.0 we will rebuild data fixes in before release to prod". rc.3 = NO new data. Lane
  (Opus) wt-t1474 / fix/T1474-boundary-waters: cause + test-first fix + PR, no data build. Data rebuild after rc.3.
  The owner-answer patch for the ticket was handed to that lane (scratchpad t1474-owner.patch).
- T1477+T1478: lane (Sonnet) wt-t1477 / feat/T1477-T1478-canonical-robots; PR, no deploy (staging deploy at the rc.3 cut).
- T1516: ui lane (Sonnet) wt-t1516 / feat/T1516-gauge-link; Android proof only (iOS kept for T1549).
- Status sweep: lane (Sonnet) wt-sweep / docs/rc3-status-sweep; 70 tickets, all have merged PRs (input list in chat C's
  scratchpad); returns the owner's rc.3 phone-check list.
- Review: W69 second review for T1474 (regs), T1478 (deploy config), T1516 (gauges). Then enqueue.
- T1549 still waits for T1545 (chat A). PR #879 (docs/T1549-owner) holds the owner's T1549 scope.
- Owner 12-13: "not everything needs second agent review. also we want this all in rc3. we are trying to get this ready
  for prod". So: second review ONLY for T1474 (angler rules); T1478 and T1516 merge on self-check + gate. rc.3 WAITS for
  T1549 (full 12-13 scope: background download, notification, free-space bar, Mapbox limits). Only T1474's data rebuild is
  after rc.3. T1549 owner line committed on PR #879's branch.
- Sweep DONE: PR #880 (70 tickets: 12 DONE, 18 owner IN REVIEW, 39 Claude-owes-proof), enqueue running.
  Owner rc.3 phone checks: T1373 (phone pass checklist), T1423, T1485, T1486, T1487, T1494, T1495, T1496, T1499, T1512,
  T1513, T1514, T1536, T1548, T1553, T1554, T1558 (+ T1516 once built, T1549). Owner non-phone: T1467 Play verdict,
  T1518 prod feeds deploy, T1386 sign privacy page. Claude owes on rc.3 devices: pictures/proof for 39 tickets (list in
  #880 body); T1446/T1447 need the post-rc.3 data release. Noted, not changed: T1489 stale Owner line; T1436 iOS toMap.
- T1549 research lane (Sonnet, read-only) → scratchpad t1549-research.md: Mapbox limits, progress, background, plan.
- #880 (sweep) MERGED. T1549 owner answers 12-13 in PR #881 (enqueuing): Android full background (foreground service +
  shade notice; still downloads if notifications refused), iPhone resumes on open, progress in the in-app bell inbox; owner
  files Play's dataSync declaration (Claude writes the words). Research: tickets/T1549-files/research.md (size M+; files
  overlap T1545 → still waits for it).
- Merged: #880 sweep, #881 T1549 answers, #882 T1477+T1478. Queued: #883 T1516 (connection-section gap noted),
  #884 T1560 ticket.
- NEW T1560 (claimed): river Conditions card's "How this spot connects to the gauge" names 08MF075 while the gauge box
  says 08KA004 (main's behaviour). Owner 12-13: "Fix in 0.12 rc3 but  this is on the river card not the gauge card? River
  card should have all applicable gauges and you could switch between forecasts on a gauge? Maybe in the app we should
  remove the gauge cards themselves? And only have the river conditions card? Idk they feel disconnected". ui lane
  (Sonnet) wt-t1560 / fix/T1560-one-gauge: fix + 34d proposal (Today/A/B[/C]) → scratchpad t1560-proposal.png; I ask him.
- T1474 lane still running (own background job). T1549 waits for T1545 (chat A, no PR yet).
- T1474 PR #885 (cause 84026a68b T1399 border.py _edge_member 5 m on_edge). Channel-50m rule dropped (broke Z15).
  Owner 12-13: Liard → "Cut at the line (Recommended)"; West Road 356364550:248725 → "Region 5 only (Recommended)".
  Lane building the general cut-at-line; then ONE Opus review (W69, angler rules), then enqueue. Data rebuild after rc.3
  (owner runs atlas: fast-fail, heavy.sh atlas 25 -- python -m pipeline build --atlas, build_parity).
- T1560 (PR #886): owner picked A for the app ("opens river card"), asked about web (SEO). My answer: A in phone + web app;
  static SEO gauge pages (/gauge/…) stay. Owner: the map explains how the HEADLINE was predicted; charts separate. Facts:
  headline = whole panel (answerFrom, panel.ts:236); box = sheetLead (heaviest donor, flow-leads); map = section_gauge
  (different rule) = the bug. Rework: drop "another gauge" words; map traces sheetLead w/o pick; ship A only.
- T1474: general cut-at-line would also cut West Road (2.5 of 24.4 km along 5/7A) and Wolverine; owner wants visuals →
  lane drawing t1474-cut-options.png (1 Liard-shape cut / 2 Liard as is in 0.12.0 / 3 cut everywhere). Then ask.
- T1474 owner 12-13 on t1474-cut-options.png: "Cut everywhere? But we just need to make sure straddling is handled
  properly. Like when straddling it gets both. A straddle should also have the side channels in the straddling section
  considered straddled too (like everything between a and b is straddling)". Lane building option 3 + a-b straddle
  (cut stage), OWNER-RULINGS line, full side build via heavy.sh, picture t1474-after.png. Then Opus review.
- #883 red = vitest-slow 2/2 hung 30 min in CI; passes locally in 102 s (flake). Rerun + re-enqueued.
- T1560 lane: map options X/Y (t1560-map-options.png) + A in phone and web app; then ask owner.
- 14:58 #883 T1516 MERGED. T1545 still no code PR (T1549 waits).
- T1560 (#886): owner rejected X/Y: headline = several gauges; map shows how the headline was made; chart lets you see
  gauges (default the primary). Built: member map (every panel gauge) + box defaults to matched section_gauge. Owner on
  that picture: size gauge marks by share; only gauges the feeds worker uses; labels = names, only zoomed in ("used to do
  a lot of this ... somehow changed"); magnitude etc. under a dropdown; title "How the estimate is made". Lane restoring
  from git history → t1560-panel-map2.png, then ask. Then NEW T1561 (claimed ref): Flow vs Level tension → 2-3 34d
  options (t1561-options.png). Both answers verbatim in T1560 ## Owner.
- T1474 (#885): owner OK'd t1474-after.png ("I think it is right but you worded it weird"; plain: a channel is in both
  only if it joins between a and b). Opus review done: must-fix single MUs (mark_mus still old 5 m rule), + id namespace,
  touch/straddle 100 m agree, SLIVER_M joins, crossing MU group, tests. Lane fixing → side build → before_pr --enqueue
  (no further review).
- 16:40 MERGED: #885 T1474 (option 3 + a–b straddle, single MUs too; owner runs the data rebuild after rc.3),
  #886 T1560 (member map: used gauges sized by share, names from z9.5, title "How the estimate is made"; box opens on
  primary gauge), #888 T1562 (later: channel half inside a–b; owner "One region but add this as a future ticket").
- T1561 (#889, feat/T1561-level-flow): owner picked A, "it should drive all": one Flow|Level|Change strip drives
  headline, map pins (voting members only) and box (default = primary if it reports the quantity, else heaviest member
  that does). Owner on t1561-a2.png: "Looks good except make sure the gauge drop down also filters on level and flow..."
  + heading "Count only used ones". Lane building picker filter + fold count, then before_pr --enqueue (approved).
- Left: T1549 (waits T1545, chat A, no PR yet); then cut rc.3 (staging + Play internal + TestFlight internal, notes,
  phone-check list incl. T1516, T1560, T1561, T1549).

## HANDOVER (chat C → chat C2), 2026-12-13 ~17:50
Done and merged: #880 sweep, #881 T1549 answers, #882 T1477+T1478, #883 T1516, #884/#886 T1560, #885 T1474 (code;
data rebuild after rc.3 is the owner's), #888 T1562 (later), #889 T1561 (one Flow|Level|Change strip drives headline,
map pins, box + picker filter; squash title still says "proposal" but the content is the final A). In the queue: #891
T1561 used-only list ("N GAUGES USED FOR THIS ESTIMATE" lists only voting gauges; not-reporting stay in their sub-fold)
— confirm it merges (make why-red PR=891 if red).
Owner asks still open from this chat: none (all answered and recorded in the tickets' ## Owner).
Next, in order:
1. T1549 (download stays in the save window with a progress bar): starts ONLY after chat A's T1545 merges (no code PR
   yet; branch feat/T1545-pick-tap-card, wt-t1545 — do not touch). Scope + owner answers in tickets/T1549-*.md and
   tickets/T1549-files/research.md: Android foreground service + notification (keeps going if notification permission
   refused), iPhone resumes on open with one plain line, bell inbox shows progress, free-space bar, 750-pack limit, bar
   look as 34d options. ui lane (Sonnet). Proof on n1_pixel_mapbox + n1_iphone_mapbox (reinstall only, one iOS job),
   one Sonnet review, enqueue. Claude writes the Play foreground-service (dataSync) declaration words; owner files it.
2. Cut rc.3: staging (incl. T1478 deploy + smoke-staging), Play internal, TestFlight internal. Release notes + owner
   phone-check list: T1373 T1423 T1485 T1486 T1487 T1494 T1495 T1496 T1499 T1512 T1513 T1514 T1536 T1548 T1553 T1554
   T1558 + T1516 T1560 T1561 T1549. Non-phone owner steps: T1467 Play verdict, T1518 prod feeds deploy, T1386 privacy
   page signing, T1477 Search Console after prod. Claude owes device pictures/proof for 39 tickets on rc.3.
3. After rc.3 (owner): data rebuild with T1474 (fast-fail; scripts/heavy.sh atlas 25 -- python -m pipeline build
   --atlas; build_parity), which also brings per-member connection facts (T1560 note) and T1446/T1447.
Scratch worktrees to remove when done: /private/tmp/claude-502/s/397606588321/scratchpad/{t1549own,t1560,t1562};
~/dev/personal/wt-t1474.
