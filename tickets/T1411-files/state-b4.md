# Batch 4 state (b012/4-tiles)

Updated 15:10 MST 2026-12-08. Taken by: batch 4 lane chat (Opus), started 12:19.

Rule now (owner 12-08): ONE PR; lanes commit locally, never push; the parent merges on this Mac; one push at PR time.

## Done (merged here)
- T1292 Help zoom line (02827e12a); T1403 items 1-3 (1ea0d4230); T1426 item 5 (e84b6d49f, seen on iPhone)
- T1438 promoted z12 (960664206); T1427 swipe + spot dot (merge of b012/4-swipe)
- T1458 units (merge of b012/4-units); trims T1440/T1441/T1444/T1394 (merge of b012/4-trims); T1442 stopped (options in ticket)
- Trimmed archives promoted to data/generated/tiles (atlas 144.5 + basemap 118.5 = 263 MB, basemap-48cccbd0ef77);
  rollback copy = data/generated/tiles-z12/
- T1443 forest + T1445 brotli moved to 0.12.1 (owner); forest code on local branch b012/4-forest (keep it!)

## In hand
- b012/4-keys (T1446+T1447, owner: ship in 0.12.0): merge, then the final keyed atlas build from this branch, promote
- b012/4-scroll: T1426 items 1, 2, 4 on the iPhone (item 4 = endless scroll on the visit page)

## Next
firstDownloadMB (listing.json + testflight-external.md x2) from the final build; one phone run both phones
(T1439 same place, airplane mode, T1427, T1458, step 5 pictures T1075/T1407/T1292/T1380); feedback-log F79-F85;
W46 self-check; one Opus review; delete this file; push; before_pr.sh --enqueue.

## Traps
- rtk push filter hides results: rtk proxy git push. Never edit the worktree mid-gate.
- Batch 6 release needs --accept-basemap basemap-48cccbd0ef77 (T1448).
- T1394 label points: on a big lake zoomed in, no name when its point is off screen: owner look owed.
- T1458: the data prints "(20 in)" already; the owner's "(19.7 in)" only lands on unbracketed numbers: owner call.
