# 0.12.0-rc.3 UI, chat A — restart page 5 (2026-12-13 09:50)

Release: next internal build v0.12.0-rc.3 (0.12.0 never went to prod; prod is the owner's). "0.12.1" tickets ride in it.
Chat B (other chat) owns T1548, T1550-T1558: page release-0-12-0-rc3-ui-batch-b.md. Don't touch its work.

## Merged
#864 T1546/T1547 (outline no longer written into data/source; build-apk.sh picks a JDK Gradle runs). Leftover
data/source/bc_boundary.exact.* moved to Trash. #865-#872 intake + T1506 owner notes.

## T1545 — pick on the map → the save window (wt-t1545, branch feat/T1545-pick-tap-card, NOT pushed)
Owner 12-13 (final): Layers → Pick a water on the map → tap any stream (named or unnamed) → the download/save window opens at once.
NO water card, NO offer row/button. "Unnamed stream · Region 2" kept. Recorded in the ticket's ## Owner (commit ba9c4a687).
Kept from earlier rounds: same tap hit-test path; unnamed save keyed by place (`place:<blk>:<m>`); corridors/growingRead.ts
(0.1/0.4/1.0 box); framing bottom inset (both rings visible); in-app timing marks `[t1545]` (pickMark.*). Measured in-app:
tap→window <0.25 s; the old 10 s was test-bed polling.
A ui lane (Sonnet) was told at ~12-13 midday to: remove the offer UI + EXPO_PUBLIC_T1545_LOOK + card opening in pick mode; update
tests and scenarios/t1545-pick.mjs; check green; Pixel n1_pixel_mapbox; iPhone n1_iphone_mapbox (simulator restart only, never
erase; last iOS run failed on simulator trouble, not the feature). Check `git log` on the branch for how far it got.
Chat A (new chat, 12-13 00:59): found NO removal commit; job t1545-ios2 (old card build) was stopped by signal at 00:59.
A new ui lane (Sonnet) started 01:05 doing the removal + check + Pixel + iPhone; report → scratchpad 966698918735/T1545-lane-report.md.
Then: one review round (Sonnet), push, `gh pr create`, `scripts/before_pr.sh --enqueue`. Web: a tap is a plain card (proven:
scratchpad web-tap.mjs, the dev server from wt-t1545 on :39218 — stop it when done).
Next after T1545 merges: T1549 (download stays in the save window with a progress bar; same files).

## T1506 — Facts map reuses the open browse map (wt-t1506, branch feat/T1506-reuse-browse-map, NOT pushed; trial)
Owner 12-13: slow path = main map (Depth/Runs mode) → tap a water → its card's Facts pinned map is a SECOND Mapbox view; "why
cant it just use the map that is already open"; "we want to be memory efficient too"; Back returns.
Trial behind EXPO_PUBLIC_T1506_REUSE=1 (phone only, default off): the Facts slot is a see-through window on the kept browse map
(not re-parented), fit + marks + lock, credits row in the window, Back restores camera/modes.
Round 1 (n1_pixel_b): memory ~440-470 MB vs 520 MB off (-55..80 MB); NOT faster (browse map's rest after the fit ≈ old draw);
lake drew grey. Round 2 (commit 36049e2b7): the card sends its depth look to the browse map; keep-zoom/pan-only fit. Its device
run + full check were queued on heavy lock 4. Pictures: scratchpad fin-off/, fin2-on/. When numbers are in: show the owner ON vs
OFF pictures + table and ask (ship the window / keep today's map / other).
**Owner 12-13 ~01:05: "A: ship the window"** (asked with r3-on vs fin-off light shots + table: 2nd open 1.2 s vs 4.2 s, cold 3.9 vs
4.3 s, memory 472 vs 520 MB; credits become an "i" button in the window). Next: make it the phone's only Facts-map path (switch
gone, the second-map Facts path on phone removed), check, Pixel + iPhone proof, PR. check6 on 36049e2b7: rc=0. Answer in the ticket (7f9cf5ecd).
Ship lane (ui, Sonnet) started ~01:45 in wt-t1506: switch removed, check7, Pixel n1_pixel_b + iPhone; report → scratchpad 966698918735/T1506-lane-report.md.

## Status 12-13 10:36 (chat A, session 966698918735; lane reports in its scratchpad: T1545-lane-report.md, T1506-lane-report.md)
- T1545 (wt-t1545): offer/card removed (38721d4d7, 40489c6cb, 04ee59dde), check rc=0, Pixel 8/8. Owner ~09:40 on named vs
  unnamed: "I like original more and we should have unnamed streams be the same as original..." (ticket bf387b259) → named stays
  on its water page's Map tab; unnamed must open its own page + window there too (not the browse map). Lane reworking; it STOPS
  and asks if the unnamed page has no map and adding one is a real feature.
  It had none (route.ts REACH_ONLY). Owner ~10:00 picked "A: Map tab for unnamed (Recommended)" (ticket a52db0ff6): every unnamed
  page gets a Map tab (web + phone; save window phone only); pick → its Map tab + window. Lane building (~1-2 days est.); pictures
  go back to the owner before it ships. iOS not proven (Maestro driver failed under load).
- T1506 (wt-t1506, last beee9e1fe, not pushed): window is the phone's one path. All device runs pass: Pixel facts-window
  (cold 3954 / warm 1011 ms, 451 MB), Pixel facts-nomap (a link cold-starts over the browse map the app mounts first, so
  no real no-map path; MiniMap fallback kept + unit test), iPhone facts-window-ios (8th submit; SpringBoard segfaults fixed by
  simctl shutdown). 10:36 Sonnet review round running; then push, PR, enqueue. Ticket PARTIAL until the owner checks his phone.
- iOS jobs share ONE simulator and broke each other overnight: only one lane on the iPhone at a time (T1506 first, then T1545).
- Then for each: one Sonnet review round, push, gh pr create, scripts/before_pr.sh --enqueue. T1549 after T1545 merges.

## Waiting on the owner
rc.2 device checks (~15 tickets: T1485-T1487, T1494-T1496, T1499, T1512-T1514, T1536). Tile rebuild items T1443/T1445/T1469.
