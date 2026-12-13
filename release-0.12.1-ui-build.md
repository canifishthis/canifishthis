# 0.12.1 UI build chat: restart page (handed over 2026-12-11, MST)

First read AGENTS.md (rules 18, 34c and 34d, W69), the 0.12.1 paragraph of `tickets/T1411-release-0-12-0-mapbox-and-satellite-first.md`, `tickets/T1493-files/plan.md` (the owner's 12-11 order) and `tickets/T1411-files/ui-0.12.1-scope.md`. Load the ui-change skill.
Earlier page: `release-0.12.1-ui.md` (the proposals chat, now closed).

## The job
The owner's order (12-11): first every proposal, then build them in one big sweep, then one internal test release that also tests the faster internal release.
- The proposals are done. Every pick is in the `## Owner` line of its ticket.
- The pictures and notes each pick came from are in `tickets/<T>-files/0121-proposals/` (#811).
- This chat:
  1. builds the picks in 3-4 lanes that touch disjoint files;
  2. runs one review round;
  3. merges;
  4. cuts one internal rc (`make rc`) on the step 13 data build (T1493, its own chat).
- Prod belongs to the owner. Play closed only after he has tested internal.

## Proposal branches (pushed, no PR). Use them as references, never merge them
| Lane | Branch | Head | Tickets |
|---|---|---|---|
| P1 | proposal/0121-p1 | 85f0a88a3 | Rules page: T1494 T1496 T1512 T1513 T1514 (and T1495 on the same screen) |
| P2 | proposal/0121-p2 | b46ee0fc5 | Map chrome: T1497 T1504 T1498 T1483/T1488 T1510 |
| P3 | proposal/0121-p3 | 24d8b4ff2 | Water, Facts, charts: T1489 T1507 T1508 T1509 T1511 T1515 T1517 |
| P4 | proposal/0121-p4 | 3b7719d51 | Phone satellite, spot, coordinates: T1502 T1503 T1505 T1476 T1482 |

- Each branch shows every option behind web-only URL switches, for example `?p2fold=g` (T1497 pick) and `?p1514=a|b|c`. P3 and P4 have their own switches; grep the branch for `proposal`.
- Build only the chosen option and delete every switch: `proposal.*`, `devColours.ts`, `accessLook.ts`, `runsTextWords.ts`, `chartLookWords.ts` and the `tNNNN` / `p*` query switches.
- Each option's new words must go into core `*_WORDS`, each with a whole-string test (rule 33).

## Final picks (the ticket Owner lines are the source; this list is a summary)
- **T1497 credits:** the fold is B. Its mark is a one-tone square "i": ink on the map, white on satellite. See `foldMarkTone`/`foldMarkColour` in `packages/map/src/chrome.ts` and `chrome.fold.test.ts` on p2.
- **T1504:** key B; bars only under 360 px; the word "Key" in ink, not purple. Part 1 needs a later wave.
- **T1498:** "you are here" is a pin on a ring (B).
- **T1510:** B.
- **T1488:** the whole-water button goes.
- **T1483:** the owner's Map tab design, variant A:
  - the panel stays one height (236 px);
  - "Flows into X" asks in a confirm sheet first;
  - the place shows under the name.
- **T1482:** point row A, with formats C (decimal, DMS, map links, UTM, plus codes).
- **T1502/T1503:** a map download button and a Layers row. Both open one satellite place, in the card-with-bar look.
- **T1505:**
  - layout A, with Close-up + Standard side by side, the Space card and river previews;
  - Sharpest stays hidden until T1522, because the SDK stops satellite packs at z15: maxZoom 15/16/18/127 saved identical packs.
- **T1476:** A, built so fish predictions can use it later (`factorRow`/`factorTrend`).
- **T1494:** C.
- **T1513:** A.
- **T1496:** B, all folded; the repeated chinook sentence shows once.
- **T1512:** A, naming the Park Board for Lost Lagoon (also T1515's place).
- **T1514:**
  - no date in the blocks; the ✓/✕ mark has its own space; answers sit in one fixed column; no key when the bar has one kind (this overrides T1372 A1, as the owner asked);
  - the answer goes at the bar's left (A);
  - when the bar would be squeezed (narrow phone, large text), the block falls back to two lines: the answer above, the bar at full width (C). Owner: "(A) normally except for narrow phone where calendar is smooshed then it becomes 2 line design again (C)."
- **T1489:**
  - A, a tint and a bar in the map's own tokens: `color.indigenous.fill`, `color.parcel.private`, `color.status.closed` (no access), `color.status.restricted` (permit);
  - folds at large text only.
- **T1507:** Facts map A.
- **T1508:** the dams line short (A) and the runs text A.
- **T1509:** model lines A; a line that stands alone takes CLEVER's own colour.
- **T1511:** zoom hint A; the span button reads "72 h + forecast"; range shades in plain words; dark High in a deeper blue.
- **T1515:** A.
- **T1517:** C (rows Rank / Sure / From).

## Known traps from the proposal lanes
- `pnpm ui` fails on dev-only literals in p2 and p3 (AccessNoticeBlock U3 12 vs 6, among others). They go when the switches go.
- p3 left 11 failing tests on today's wording: DonorPanel, P16 whole-lines, donor reading and the T1358 amber chip. Rewrite them with the picks.
- `scripts/app-dev.sh` must serve the web fonts (`/assets` returned 404, so shots fell back to a serif face). After a bundle change, restart Metro with `--clear`.
- The "B.C. SYNOPSIS" badge is wider than its words on the web.
- Core spells the open mark two ways: `salmon.ts` writes "✓ Open" and `keepHeadWord` writes "✓Open". Make it one.
- The T1495 spinner comes from `RegsLayerStrip.tsx:35`. CornerStrip uses radio roles.
- The local `matches.json` is in the old links/2 format.
- The part name flips between long and short (a Place measuring bug).
- On Pitt River, the pinned chips row is sometimes missing (a loading race; cause not found).
- The Space card's phone bar needs its own key words.

## Standing rules
- Heavy jobs (emulators, simulators, full suites) only through `scripts/heavy.sh`. Give slots back to the step 13 chat when it asks.
- Emulators: n1_pixel_mapbox and n1_iphone_mapbox, reinstall only, never erased. n1_pixel_b is on port 5584, lock 4.
- Every UI change lands on both maps: web MapLibre and phone Mapbox.
- Lanes are the `ui` agent type with a model passed: Opus where an angler answer can change, Sonnet otherwise.
- A look that was not picked is a new question for the owner (AGENTS 34d). Build with the stated default meanwhile.

## State
- Owner 2026-12-11 ~00:55, going to sleep: "please continue working on these. make sure they are grouped into
  concise minal pr ideally as few prs as sensible." → 5 PRs: T1523 (fonts, tiny) + one per lane. Approved picks merge
  while he sleeps after check + review (memory: approved items merge while away).
- File grants: L1 got shell/RegsLayerStrip.tsx (T1495), core/inseason.ts (T1513), water/fixtures + answers.generated.ts
  (regen only). Badge.tsx refused mid-sweep: the B.C. SYNOPSIS badge width is a follow-up after the merges.
- 2026-12-11 00:45 MST: build chat started. Picks re-read from the tickets on origin/main (the pick summary above swaps
  T1498/T1504/T1510: T1504 = credits fold B, T1498 = Key button B, T1510 = pin on a ring; the tickets win).
- Lanes running (`ui` agents, worktrees ../wt-0121-l1..l4, one PR each, NOT enqueued until the review round):
  - L1 Opus: T1494 T1495 T1496 T1512 T1513 T1514 + the one open-mark spelling. Files: core/regs/**, salmon*.ts,
    ui-native/regs/** (not AccessNoticeBlock), the T1512 pipeline bit.
  - L2 Sonnet: T1523 first (app-dev.sh does not serve web fonts; own small PR, enqueued), then T1497 T1504 T1498
    T1483/T1488 T1510. Files: map/src/** (not style.ts), ui-native/shell/**, WaterFrame, water/WaterMapView.
  - L3 Sonnet: T1489 T1507 T1508 T1509 T1511 T1515 T1517. Files: P3's list + AccessNoticeBlock, theme, themes json.
  - L4 Sonnet: T1502 T1503 T1505 T1476 T1482. Files: P4's list; one mount in WaterMapView (own commit, rebases
    over L2).
  - core/src/index.ts is append-only for all.
- Not in this sweep: the scope page's plain fixes (T1481 T1484-T1487 T1491 T1499 T1471 T1500 T1501 T1506); after
  the picks, if the owner wants them in the same rc.
- Step 13 (T1493, own chat): still profiling overnight (atlas, reach, tiles), branch perf/T1493-atlas-speed unpushed.
  The rc waits for its merge.

- PRs: #812 T1523 MERGED (Metro dev middleware serves /assets/fonts). #813 L4 (head 580ca3df1, CI fixes in; phone
  shots l4-phone/l4-ios on heavy.sh; web after). #814 L3 (head 4400b8ce0; next: delete dead About code, CI, pictures).
  I built data/generated/outline/bc_outside.geojson (was missing; app-dev.sh refused without it).
- Look questions for the owner (defaults built), ask in one batch with pictures at the end:
  - L4: previews at z16, 2 km up the river; Close-up preselected; phone bar words "This save takes N% of it." and
    "This save: ..."; day pane only on predicted days.
  - L3: "normal range" outside the key → "range of past years" / "no past-years range (too few years of data)"; zoom
    hint stays while a value is read; Change keeps its two estimate lines; "No public access" tag now closed red.

- #814 L3 DONE: head 6c33175f3, CI 33/33 green. Pictures scratchpad/l3/{web,tags,android2,ios2}. For the review:
  ios2/L3-2-flow-chart.png (dark): the "half of years" / "9 in 10 years" key squares look the same grey (T1511 C
  asked stronger fills); "middle level" shows no mark; range fills in the chart body not yet seen. Owner question:
  Indigenous vs private tag browns close on dark.
- #813 L4: head 48f865a79, CI green incl. CodeQL (ReDoS in coordinates.ts fixed: 300-char cap, one whitespace
  collapse). Web shots in scratchpad/l4/web; iOS in l4/ios (partly); Android l4-phone5 queued.

- #813 L4 DONE: head 48f865a79, CI + CodeQL green. Pictures partial (scratchpad/l4/{web,ios,android}): day pane
  unseen on both phones (owner sees it in the rc); Android dark/1.3 missing (n1_pixel_mapbox degraded: uiautomator
  and Maestro failures; a seeded spot "Testbed L4 h9qj" may remain on it; remove via the app). Possible app bug to
  check in the rc: on iOS the add-spot page's Next stayed under the keyboard.
- #816 L2: head 554f23f28, check green. Sent back: the T875 steps test was loosened on the split (place line wrap
  moved the steps; pick is "fixed while stepping"), fix the cause; phone pictures queued (n1_pixel_b if
  pixel_mapbox fails). Not checked: Place long/short flip, Pitt River chips race.
- L1: still running (its check job).

### 2026-12-11 ~12:00 update
- All four lanes are done, and every PR is 33/33 green: #816 d733eecc8, #815 d66c77c16, #814 6c33175f3, #813 48f865a79. None enqueued.
- #815: the CodeQL fix replaced the regex with a split on "|". Older apps ignore cited.body, so the data can ship first. Phone pictures: scratchpad/l1/{android,ios}.
- #816: `lift` was dropped, and WaterFrame reserves room for a 1-line name plus a 2-line place. Fixed a lake losing its "Flows into" link, and the sheet now says "this water's map". Pictures: scratchpad/l2/phone/{android,ios-run2}. The T1510 pin on a ring was NOT seen on either phone, and the iOS narrow Key can't be shot. Kept the testbed l2-picks scenarios.
- The single Opus review agent over all four PRs was started at about 12:00. Next: fix its findings, then enqueue in order 816, 815, 814, 813 (813 rebases over 816).

### 2026-12-11 ~14:30: all four merged
- Merged: #815 (L1 rules), #816 (L2 map chrome), #813 (L4 satellite/spots/coords), #814 (L3 water facts/chart). #812 (T1523) merged earlier.
- The one Opus review found 2 blockers, both fixed before the merge:
  - #816: the web credits folded on pointerdown, so the card could not be opened by tapping the words.
  - #814: the chart key had no mark for "middle level", and its two range squares looked alike.
- Also fixed in the same round:
  - #813: the Google link pin is found past the 300-character cap.
  - #813: the longitude-first pair was removed (not picked).
  - #816: the steps test pins 1- and 2-line cases again.
  - #816: the view model carries the water name.
- Line caps on the Map tab name/place were tried and reverted: they broke the never-cut guards.
- Follow-ups (not done):
  - (a) Map tab top bar grows if a place wraps to 3 lines or a name wraps (review item 5).
  - (b) waterPlace.ts holds a single place for the whole app (item 7).
  - (c) MapCredits/trace-overlay literals (0.2 ring opacity has no token).
  - (d) B.C. SYNOPSIS Badge width.
  - (e) The T1510 pin on a ring was never seen on a phone; check it in the rc.
  - (f) The iOS add-spot Next stays under the keyboard.
  - (g) A leftover spot "Testbed L4 h9qj" may still be on n1_pixel_mapbox.
- T1512 reports one failure per run on waters with no cited.body until the data rebuild ships, so the rc must carry the new data. Older apps ignore the field.
- Next: the rc (make rc, internal only) after step 13 merges. Step 13 had no PR at 14:30; its page says run 2 and the final candidate are still to come. Then ask the owner the batched look questions and the plain-fixes question (lists in State above).

## Next
1. Owner 2026-12-11 ~01:00: "not all need a secon dagent to review. maybe just one agent to review it all at end
   before merge". So when all four lanes report: ONE review agent (Opus, as L1 is sensitive) over the four PRs
   together, briefed with the owner's pick lines + the diffs only. T1523 needs no review (small, enqueued by L2).
2. Fixes, then `scripts/before_pr.sh --enqueue` per PR; merge order L2, L1, L3, then L4 (rebases its mount).
3. When step 13 has merged: `make rc` (internal only). Prod is the owner's.

### 2026-12-11 09:10 MST: internal test build out
- Step 13 merged as #817. The cut computes 0.12.0, and release/0.12.0 already exists, so I asked the owner: "PR build, no data release".
- Opened #818 (a T1411 docs line, plus one owner answer moved to T1411-files/owner-history.md for the budget). Ran `make pr-build PR=818` via heavy.sh, rc=0 in 19 min: 0.12.0-pr818.1, build 53, on Play internal and TestFlight internal ("What to Test" set), with staging's current data. #818 enqueued.
- Not tested by it: the faster data build (no data release). Owner's phone pass: the T1510 ring pin, iOS add-spot Next under the keyboard, Lost Lagoon's T1512 line (old data, so one failure report per run).
- Still open: the batched look questions and the plain-fixes question (lists above); follow-ups (a)-(g).

### Owner 2026-12-11 (after the PR build)
- Map tab top bar growing when a place wraps to 3 lines: "this is okay as long as the nav bar at bottom does [not] move around". Keep it; the bottom tab bar must stay fixed.
- Plain fixes left out of the sweep, and the small follow-ups: "yes to other small stuff". Build T1481, T1484-T1487, T1491, T1499, T1471, T1500, T1501, T1506, plus follow-ups (b) waterPlace, (c) the literals, (d) the B.C. SYNOPSIS badge width, (f) the iOS add-spot Next under the keyboard.
- The look defaults: the owner flags any he dislikes while testing build 53; no flag means keep.
- The owner is testing build 53 now. He asked about a new chat for the other 0.12.1 items; a prompt was given.

## Owner 2026-12-11, build 53 test finds (filed in #835: T1531-T1536, note on T1501)
Lanes started (not enqueued; one review at the end):
- S (opus): T1531 Fraser save frames the wrong part of the river, plus T1501, the Corridors layer. Worktree wt-0121-sat.
- K (opus): T1532 credits under the bottom cards and in the corner, plus T1533, the key info, as a PR. Also the T1534 and T1536 options on proposal/0121-r2 (pictures go to the owner as one batch). Worktree wt-0121-key.
- P (sonnet): T1535 cold load (measure, then warm up) plus T1506. Worktree wt-0121-warm.
Still to do: the plain fixes T1481, T1484-T1487, T1491, T1499, T1471, T1500, T1506 (now part of P), and follow-ups b, c, d, f.

## 12-11 evening: PRs, picks, clashes
- Owner picks: T1534 A (docked bar), T1536 A tuned (river marks < 1.5x, lake marks bigger, labels stronger). In tickets.
- PRs (none enqueued yet): #837 lane S (T1531 save frames the open part, T1501 Corridors is a layer); #839 lane K
  (T1532 T1533 T1534 T1536); lane P (T1535 warm-up, T1506) branch perf/T1535-warm-up, no PR yet.
- Clash with the rest chat's #842 (T1537 paused card): MapScreen.tsx, RulesFoot.tsx (K), MiniMap.tsx (P),
  WaterMapView.tsx (S). #842 is small and goes first; my lanes rebase on main after it. Never edit its branch.
- Clashes inside mine: Shell.tsx (S, K), WaterViews.tsx + T1297.info-tab.test.tsx (K, P), testbed index.mjs (all).
  Merge order S, K, P; each rebases on the one before.
- Emulators: one shot run at a time via heavy.sh; the rest chat's wt-0121-rest-shots also uses them.
- Not built: T1531 item 3 (drag a box to save a too-long part): needs options for the owner.
- 12-11 late: review round done (one agent over #837 #839 #843; fixes in). #843 merged. #839 rebased (scenario line
  union), check green 11095, enqueued. Owner: T1536 tuned "Yes, ship it"; T1501 outside outline → A normal map (own
  PR after #837, lane S); T1531 preview spot "Leave it as is"; zoom steps + save button + words "Yes, keep".
  Next: #837 rebase after #839 → I enqueue; lane S builds T1501-A; then small-fix list; then internal rc.
  Open look for later: the capped key card (text 1.3) shows no scroll cue.

## 2026-12-11 night (coordinator)
- #839 merged 02:45Z. #837 enqueued at a455cdb8a. #844 (T1540 + T1542 tickets) enqueued at a0a63a6dc.
- Credits "i": owner picked A (white card everywhere) → T1542; lane K (ad60ad15a8448e9b4) builds it on fix/T1542-credits-i-card. proposal/0121-r4 is reference only.
- T1541 (#846, based on #837's branch): owner says "Needs the green woods" — beige outside not shippable; lane S (ad2cb800633bdb366) finds a way (clipped raster at save time is the leading idea).
- Still open: T1540 options; scroll cue on the capped key card; approved small fixes; rc after step 13.

## 2026-12-11 late: chat split (owner: "Current plan seems good")
- A NEW chat owns the approved small fixes (T1481, T1484-T1487, T1491, T1499, T1471, T1500, T1506, follow-ups b/c/d/f); its page is release-0.12.1-small-fixes.md. It stays off #846's files (imagery.ts, corridorStyle.ts, WaterMapView, LayersSheet, corridors.test.ts) and tells this chat when done.
- THIS chat keeps: T1541 green ground (#846), #837/#847/#848 through the queue, T1540 options, the internal rc (after the small fixes merge and step 13 is ready).
- #837 fell out twice: a pipeline test (passes on main; likely the #845 merge at the same time), then the docs picture budget. #848 archives 24 closed tickets (+395 KB room); #837 pictures shrunk to 360 wide.
- #847 = T1542 white card, queued.

## 12-12 06:45 UTC
- #837 (T1531 satellite save) MERGED after rebase over #847/#848 (SCENARIOS line kept both; pictures shrunk). Full check 11119 passed in wt-q837.
- Lane S (ad2cb800633bdb366) told to rebase #846 onto main, retarget base to main, no enqueue; owes green-ground pictures + T1541 owner line.
- Next: show owner T1541 green woods; T1540 options; rc after small-fixes chat + T1493 step 13.

## 12-12 ~08:00 UTC
- #846 (T1541 green woods) MERGED 07:44 after owner "Yes, ship it" + one review (5 fixes, check 11140 green). #851 (T1543 follow-ups: z11 edge line, runways, style size, unshot pictures) MERGED.
- Lane T (ui, opus, ad9133177dd35e761) building T1540 options on proposal/0121-t1540 in wt-0121-t1540; reports a sheet; I ask the owner.
- Step 13 finished (t1493-step13.md): rc uses main >= 63cdd2a5f. Small-fixes chat: #849, #850 open, lane B pending; rc waits for them.
- Small-fixes chat noted: corridor-save test steps 5-10 failed (kept row at bottom of Offline maps needs a scroll). Lane S run 8 passed it; recheck on main after #846 before the rc.
- Worktrees removed: sat, q837, l4, docs, intake-53, warm, key-prop, r4, archive (all PRs merged).

## 12-12 ~16:46 UTC
- #853 merged main into release/0.12.0 (9fd5471ac). Main checkout is ON release/0.12.0 for the rc; switch back to main after.
- rc.2 rehearsal (scratchpad/rc-dry2.log) stops: (1) atlas needs rebuilding on step-13 code -> `heavy.sh atlas-rc2 -- pipeline build --atlas` running in the main checkout (log scratchpad/atlas-rc2.log); then read parity, `--promote`. (2) build-apk same-version stop for rc.2 -> #856 (rc.py passes --same-version for rc.N>1), enqueued; cherry-pick to release/0.12.0 by PR after merge. (3) fresh-copy test_front_door clean: flake under load (passes alone, passes --only). (4) review frontend node_modules: npm ci done. (5) "HEAD not rc.1": clears when the release step tags rc.2.
- Owner 12-12: Conditions pale words -> T1544 #855 (\"forecast unsure\" / \"Pale days mean the forecast is unsure\"), enqueued; next rc.
- #854 (T1540 B): lane T fixed review findings, running its check.

## 12-12 ~17:20 UTC
- #854 (T1540 B), #855 (T1544), #856 (rc same-version) all MERGED on main. #857 brought main into release/0.12.0 (d5c30fb95; tree = main). Main checkout fast-forwarded to it.
- Atlas rebuilt (23 min) on 9fd5471ac and PROMOTED: items 21,313 same; sections +1 in regions 5, 6, 8; the 3 unplaced gauge defs (08HD024, 08ME002, 08MH032) were already in the old atlas.
- `make rc DRY=1` running again (scratchpad/rc-dry3.log). Then the real `make rc` -> v0.12.0-rc.2; then its push line + merge-back PR; T1544 ticket DONE in the merge-back.
- Worktree wt-rc2b (branch merged) can go.

## 12-12 ~17:45 UTC — HANDOVER (chat long)
State:
- Main checkout /Users/dawson.horvath/dev/personal/canifishthis is ON release/0.12.0 at d5c30fb95 (#857 = main incl. #854 T1540, #855 T1544, #856 rc same-version). Atlas rebuilt + PROMOTED (data/generated/atlas/full; full.prev = old).
- `make rc DRY=1` was running (log /private/tmp/claude-502/s/775317839353/scratchpad/rc-dry3.log; tests passed, was at the site/seo step). Read its end: exit and any STOP lines. If the process is gone and the log has no final line, run it again.
- Owner: "A: cut rc.2 now" (before a phone check of T1540). NEXT: real `make rc` in the main checkout -> v0.12.0-rc.2 on Play internal + TestFlight internal (never prod). Watch: fresh-copy test_front_door flake (passes alone). Then do the push line it prints (git push origin release/0.12.0: versionCode commit + feedback log) and open the merge-back PR release/0.12.0 -> main. Then switch the main checkout back to main. No autostash; never touch untracked data/source/bc_boundary.geojson.
- Owner on T1540 no-name card: no words; unnamed streams must open their card and save a corridor "the same way as taping on map opens card" -> T1545 (filed, #858 queued, with T1540 owner line and T1544 DONE). Build T1545 after rc.2 (ui lane, both engines, one tap path).
- Left on 0.12.1: T1545; T1506 step 2 (Facts depth chart no-shift); T1443/T1469 need a tile rebuild; T1543 is 0.12.2; T1484 ring on scale label (short web maps); key card scroll cue at text 1.3; recheck corridor-save phone test; ~15 tickets await the owner's look on rc.2 (T1494-T1496, T1512-T1514, T1485-T1487, T1499, T1536...).
- Cleanup when merged: worktrees wt-0121-t1540, wt-pale, wt-rcsame, wt-rc2b (holds docs/T1545-unnamed-pick until #858 merges); scratchpad/fc.

## 12-13 ~00:30 UTC — rc.2 SHIPPED to internal; HANDOVER
- v0.12.0-rc.2 = data r-84bc248084d8 (LATEST, staging) + build 54: Play internal (versionCode 54) and TestFlight internal. Speed report attached to the GitHub release v0.12.0-rc.2. Prod untouched (owner's: CONFIRM_PROD=r-84bc248084d8 python -m pipeline release --prod r-84bc248084d8).
- Stops on the way and what was done:
  - binding diff: +3 sections only (atlas +1 in regions 5, 6, 8), nothing lost/rescoped -> --accept-diff (AGENTS 62). Chipmunk/Toms "scope unresolved" = the R5 copies of 6-1 rows; the R6 rows bind the lakes (same as live).
  - slow tier: T57 unnamed-trib sweep result refreshed (10f084f95; 0 unexplained).
  - promote: untracked data/source/bc_boundary.geojson. Owner said delete; moved to ~/.Trash, but the release's follows WROTE IT AGAIN (13:53; `drawing_copy` with a source tree rooted at data/source). Second copy also in ~/.Trash (bc_boundary.rebuilt.geojson). OPEN: find the run that writes it there (bc_boundary.boundary_path / SourceTree.outline_dir with _root=data/source); also tests_still_good counts ANY untracked file once HEAD moves.
  - staging upload: GitHub env `feeds` allowed only main; owner "A: allow release/*" -> added release/* branch policy.
  - site smoke: credits fold (T1497) -> #860 (merged into release) opens the "i" first.
  - android/ios fast-fail: make rc's EXPO_PUBLIC_APP_RC/BUILD_NUMBER leak into test_rc/test_pr_build (4 tests) -> built by hand with --no-fast-fail=<reason>; fix #861 (queued to main).
  - android Gradle: ~/.zshrc JAVA_HOME = Temurin 27 ("class file major version 71"); built with JAVA_HOME=Android Studio jbr (25). OPEN: build-apk should refuse/override a JDK Gradle cannot run (or tell the owner to change .zshrc).
  - #859 (front-door test ignores DRY) merged on main.
- Merge-back #862 (release/0.12.0 -> main) queued; watcher was on #861 + #862.
- Main checkout: on release/0.12.0 at c18788004 (clean). After #862 merges: `git switch main && git pull --ff-only`.
- Worktree left: wt-rcenv (fix/rc-tests-env, #861) -> remove after merge.
- NEXT for the new chat: T1545 (pick on the map = same path as a tap, any stream, corridor save from that card; ui lane, both engines); T1506 step 2; the two OPEN items above as tickets; owner checks rc.2 on device (~15 tickets).

## 12-13 — CLOSED
- #861 and #862 MERGED on main (350370e85). Main checkout on main, clean. My worktrees and branches removed. wt-t1530* belong to the data-build chat.
- ~/.zshrc JAVA_HOME now = Android Studio JBR (Java 25); backup ~/.zshrc.bak-java27. build-apk works without overriding it.
- Next chat: T1545; tickets for the bc_boundary.geojson writer + tests_still_good untracked count, and build-apk JDK check; T1506 step 2.
