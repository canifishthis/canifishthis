# 0.12.1 UI build, chat 2 — restart page

Started 2026-12-13 ~01:50 UTC after rc.2 (build 54, data r-84bc248084d8) shipped to internal. Prev page: release-0.12.1-ui-build.md.

## State
- T1545 (pick = tap card, any stream, corridor save from the card): ui lane (Sonnet) building in ~/dev/personal/wt-t1545 (feat/T1545-pick-tap-card). Not pushed. Next: my review, one review round, proofs on web + n1_pixel_mapbox + n1_iphone_mapbox, before_pr.sh --enqueue.
- T1546+T1547: PR #864 gate PASS, ENQUEUED at c199369a6 (JDK range capped at 25: only 25 proven). Review: no findings.
- After T1546 merges: move the git-ignored leftovers data/source/bc_boundary.exact.{wkb,json} (12-09) to ~/.Trash.
- Next: T1506 step 2 (Facts depth chart, no shift).

## Still waiting on the owner
rc.2 device checks (~15: T1494-T1496, T1512-T1514, T1485-T1487, T1499, T1536…); T1443/T1469 need a tile rebuild; T1543 = 0.12.2; open: T1484 ring on scale label, key card scroll cue at text 1.3, corridor-save phone recheck.

## 12-13 ~02:30 owner asks (rc.2)
- Filed T1548 (Corridors layer streams = Satellite paint), T1549 (Download stays, progress bar; look = proposal), T1550 (Gear/Method drop "Who says so"): PR #865, gate + enqueue running (wt-intake-1548).
- "Pick a water then tap: very long time to show download pane" -> goes into T1545 (add Owner line + measure tap->window on the new path). NOT yet written into the T1545 ticket (its worktree was mid-build).
- T1545: lane done (280547c62 + ce0719144 place key + real extent). I wrote scenario t1545-pick (99bd88877); Pixel build+run via heavy.sh running; web regression script in scratchpad/webshots/web-tap.mjs (dev:web from wt-t1545 on 39218; tile server 39217 is NOT mine).
- ~02:50 owner: T1551 (sturgeon licence line under its fish; ask salmon/steelhead — proposal) + T1552 (How to tell hatchery beside "Hatchery only"): PR #866 queued.
- T1545 PHONE PROOF: named OK; UNNAMED window "could not read" (open section -> 25 km box -> tile zoom misses the small stream). Sent back to lane (fix + rerun t1545-pick + timing tap->offer, Save->window). Run folder: wt-t1545/app/tools/testbed/out/runs/2026-12-13T02-29-06.
- Web check: first run blocked by "Before you fish" notice; rerun with dismissal (scratchpad/webshots/web-tap.mjs).
