# Storage savings build (T1584-T1591) — restart page

Owner picks 2026-12-14, verbatim: "C: B + big changes"; "Drop basemap's copy (Recommended)"; "All data changes in rc6 but
it isn't a rush doesn't need to be done tonight"; then, on building in the measuring chat: "Not in this chat".
Measurements: tickets/T1576-files/savings.md. Tickets: T1584-T1591 (each says its order, its W69 review, its speed tests).

Order (mine): T1585 + T1586 map files first, measured ON TOP of T1443 forest option E (basemap 118.46 -> 89.72 MB, cut 8,
`basemap_grid.WOOD_CUT`); T1584 phone caches (Opus build + Opus review; step 2 waits on the T1581 lane's answer, via the
T1576 chat); T1587 looks as 34d options; speed tests before T1588/T1589/T1590 are built. T1591 is small, any time.
rc.6 (release chat C6) waits for all of these; C6 wants each lane's main PR + merge sha, and what the rc.6 app carries
(T1588 tile reader, T1589 style marker, T1584, T1590). Under a "release hold on": pause heavy jobs and emulators only.

## Build chat state (2026-12-14 23:15 MST)
Wave 1 running (worktrees from origin/main): T1584 steps 1,3-6 (Opus, wt-t1584, n1_pixel_b lock 4; stops before
enqueue for the Opus W69 review); T1585 items 1,3,4 (Sonnet, wt-t1585, lock 1; stops before enqueue for W69 review);
T1591 (Sonnet, wt-t1591); T1588/T1589 speed tests only (Sonnet, wt-t1588-speed, lock 1 + n1_iphone_mapbox).
Waiting: T1585 item 2 + T1586 + T1587 on #944 (forest E) merging; T1584 step 2 on T1581's answer; T1590 next wave
(measure the peak first); T1588/T1589 builds after the speed results.

## 2026-12-15 ~00:15: paused by C6's rc.5 release hold
- T1591 DONE: #945 merged a195cbf4b (finding); #950 enqueued (fetch guard allows the 8 rows by crossing id; GOTCHAS
  entry). Owner: "nae 8 rows dont need to report it. wouldnt get fixed... but add to gotcha list."
- T1584: PR #951 open, NOT enqueued (64668d48d code, c601b91de ticket; wt-t1584). Opus W69 review running. After the
  hold: device proof on n1_pixel_b (holds the T1584 APK now: reinstall 0.12.0 first, then t1584-proof alone first).
- T1585: uncommitted in wt-t1585 (+ wt-t1585-base; side builds data/generated/tiles-t1585-*). Measured: atlas -10.17 MB,
  rule book -1.14 MB (text/links/pages same), glyphs only -2.6 MB disk. NOT pixel-neutral: labels moved (buffer or
  2048 grids). After the hold: rerun VN (name off) and VBN (+buffer) to attribute; ship only the neutral part; the rest
  is a look change (T1587 34d). Glyph device check not done.
- T1588/T1589 speed lane: paused, not reported yet (wt-t1588-speed).
- T1584 step 2 (T1576 chat relayed T1581's answer, 12-15): after #947 merges, add `d.packs.free().catch(report)` in
  `saver.start()` after the listing (#947's `free()` = clearAmbientCache; no new T1148 file). Owner kept the privacy
  words: "A: keep the words (Recommended)".
- 12-15 owner answers: T1589 "C: Park it" (POSTPONED, e254b45ce local on docs/T1588-T1589-speed, PR #955; T1588 speed
  done: zstd -28.7 MB, decode faster; reader not built). T1584 toast: "report only no toast but make sure the app will
  try again behind the scenes" (lane removing the toast; W69 fixes 62354645b local in wt-t1584).
- After "release hold over": push + enqueue #955; push #951 fixes, device proof on n1_pixel_b (reinstall 0.12.0 first),
  then enqueue; T1585 VN/VBN attribution builds + glyph device check; T1591 #950 merge sha to C6.

## 2026-12-15 after the hold
- Landed/queued: T1591 #950 merged 0f9277566 (sent to C6). #955 (T1588/T1589 speed, T1589 POSTPONED) enqueued.
  T1585 #961 enqueued (cf59a8ca5): tile `name` off -0.79 MB + rule book -1.14 MB, neutral (my check stood in for
  W69: no style/label/tap reads `name` off stream/lake/wetland). Glyphs kept (a missing range raises a report).
- #962 (T1586 branch, NOT enqueued): basemap roads/boundaries z12 2048 -5.46 MB on top of E, but 1 % edge shift at z16
  -> look change; T1586 water only -2.0/-3.8 MB, look change. Both wait for the owner's pick.
- T1587 34d lane running (ui agent, wt-t1587): pictures + questions for every look cut (atlas buffer -6.58, atlas
  grid -2.80, roads z16, basemap water, items 1-7). Then ask the owner in one batch.
- T1584 #951: device proof running on n1_pixel_b; enqueues itself if it passes. Step 2 after #947.
- Cleanup after merges: data/generated/tiles-t1585-{base,new,VN,VBN}, wt-t1585-base, scratchpad/b/*; check that
  `t1585-glyph-restore` ran (n1_pixel_mapbox map-assets back to 768 files).

## 2026-12-15 owner picks (T1587, PR #964 records them verbatim)
Keep: a (atlas buffer), j (book photos). Cut: b, e (lane wt-t1587-atlas, perf/T1587-atlas-cuts), c, f (earth off,
island names kept), g (lane on #962, wt-t1586), i (coho web palette; lane wt-t1587-app), h glyphs "after a phone check"
(same lane). d: "Drop all maybe?": the #962 lane measures drop-all + one montage; ask him again with it.
Merged: #955 0425767f3, #961 80c709c8d (both sent to C6). #947 merged: T1584 step 2 goes to the T1584 lane as a
follow-up PR (W69 review by me before enqueue).

## 2026-12-15 late: state for the next chat
Merged (sent to C6): #950 T1591 0f9277566; #955 speed 0425767f3; #961 T1585 80c709c8d; #951 T1584 b91474299;
#964 T1587 picks c411acd7c; #965 coho loader 045ce9f33.
In flight:
- #966 T1587 b+e atlas (-7.57 MB), enqueued 720493a3e (lake_name back on 4096; the z11 lake-label 2->3 is a knock-on
  of the picked stream-label change).
- #962 basemap c+f+g (-16.15 MB): owner "A: Fine, ship f (Recommended)" for the border tint; the basemap lane re-arms it,
  then builds d option C as a new PR (owner "A: Only what lies under (Recommended)", -3.80 MB).
- Glyphs: owner "A: 12 ranges, typed Arabic/Hindi not drawn (Recommended)" (-8.14 MB); lane builds + phone check.
- #967 T1584 step 2 (one-time sweep, mark satellite-swept.txt): Opus W69 review running; enqueue only after it.
- Not started: T1590 (update peak; measure first on the emulator; W69 review: install/delete paths).
Known: saved satellite does not draw offline (T1594 covers it; not T1584's doing). Cleanup after merges: worktrees
wt-t1584, wt-t1584-sweep, wt-t1585, wt-t1585-base, wt-t1586, wt-t1587, wt-t1587-atlas, wt-t1587-app,
wt-t1588-speed; data/generated/tiles-t1585-*, tiles-t1587-e; scratchpad side files. C6 wants each PR + merge sha.

## 2026-12-15 later
Merged (sent to C6): #962 basemap c+f+g c9ed723e7; #967 T1584 step 2 32e452ccb. Enqueued: #966 (atlas b+e),
#968 (map fonts, 13 ranges: the 12 picked + U+25C0 flow arrow, -8.09 MB), #969 (T1586 water option C, -2.94 MB on
top of c+f+g). Removed: wt-t1584, wt-t1584-sweep, wt-t1585, wt-t1585-base, wt-t1588-speed, wt-t1587, wt-t1586,
data/generated/tiles-t1585-*, tiles-t1587-e. Left: wt-t1586c (#969), wt-t1587-atlas (#966), wt-t1587-app (#968):
remove after they merge, then send C6 their merge shas.
NEW FINDING (needs a ticket, claim it): n1_pixel_mapbox's 768 map-assets glyph files were 0-byte stubs stamped
2026-12-04 07:33 (its install), so that device drew NO map labels; the release's own map-assets-1 has 768 real files.
The font lane wrote the release bytes in (sha256 match assets.json); labels draw now (scratchpad
t1587/phone/healthy-mamquam.png vs now0-mamquam.png). Unknown whether the app's asset install or the test bed wrote
the stubs: find out whether a real install can end with 0-byte glyphs (W46: that must be refused and reported).
Next: T1590 (not started).
- Closing (old chat): #968 merged a9daf607f, #969 merged 78c94bae4 (both sent to C6). Removed wt-t1586c, wt-t1587-app,
  wt-t1591. Left for the new chat: #966 (wt-t1587-atlas) to merge, send C6 its sha, remove the worktree.
