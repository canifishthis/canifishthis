# 0.12.1 UI build, chat 2 — restart page

Started 2026-12-13 ~01:50 UTC after rc.2 (build 54, data r-84bc248084d8) shipped to internal. Prev page: release-0.12.1-ui-build.md.

## State
- T1545 (pick = tap card, any stream, corridor save from the card): ui lane (Sonnet) building in ~/dev/personal/wt-t1545 (feat/T1545-pick-tap-card). Not pushed. Next: my review, one review round, proofs on web + n1_pixel_mapbox + n1_iphone_mapbox, before_pr.sh --enqueue.
- T1546 (bundle build wrote bc_boundary.geojson into data/source: `SOURCE.under(<source root>)` now = SOURCE) + T1547 (deploy/lib/java-home.sh: JDK Gradle can run, else the JBR with a line, else precheck FAIL): ~/dev/personal/wt-t1546 (fix/T1546-T1547-outline-jdk), 830ed6f5e. 155 + 495 + 70 (data) tests pass. Second review running (W69: build scripts). Then before_pr.sh --enqueue.
- After T1546 merges: move the git-ignored leftovers data/source/bc_boundary.exact.{wkb,json} (12-09) to ~/.Trash.
- Next: T1506 step 2 (Facts depth chart, no shift).

## Still waiting on the owner
rc.2 device checks (~15: T1494-T1496, T1512-T1514, T1485-T1487, T1499, T1536…); T1443/T1469 need a tile rebuild; T1543 = 0.12.2; open: T1484 ring on scale label, key card scroll cue at text 1.3, corridor-save phone recheck.
