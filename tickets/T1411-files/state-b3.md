# State: batch 3, map and satellite (`b012/3-map-satellite`)

- Updated: 2026-12-07 23:31 MST
- Taken by: batch-3 chat (Opus), started 2026-12-07 21:20 MST
- Done (on this branch): T1264 + T1266 closed (merged earlier, a46c593f0); T1104 built (cc7bcca97); T1378 built,
  incl. the owner's small button on the Facts small maps (lane b3lane/T1378, head e558805d7); T1303 measured, look cache,
  B (key moves at once) on the web, owner OK'd it for the phone too (b3lane/T1303B, d3333b1ae).
- In hand: T733 (lane in wt-b3-T1303, branch b3lane/T1303): the Run timing switch composes the phone style 3 times;
  make it once. Not merged yet: merge b3lane/T1303 when it reports.
- Proof owed: one phone walk (n1_pixel_mapbox + n1_iphone_mapbox) on the merged tree: T1303 B (key at once, button busy)
  and the T1378 small button's final spot under the zoom stack; then full check, self-check, Opus review, PR.
- Traps: the machine's push lock is contended (several batches); push with BEFORE_PUSH_LOCK_WAIT=60. Lanes commit only,
  never push. T1378 touched files outside the batch list (Shell.tsx, WaterModeHost, useMapColouring, PickView,
  core/corridors.ts, InfoPanels.tsx + StreamMapCard.tsx one line each); T1303 B edited ui/heldLook.ts (+ comments in
  Shell.tsx / HeldKey.tsx). Name these in the PR.
