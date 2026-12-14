# 0.12.0-rc.3 UI batch B — restart page (split from the T1545 chat, 2026-12-13)

Release: next internal build is v0.12.0-rc.3 (0.12.0 never went to prod; prod is the owner's). Tickets say "0.12.1": same build.

This chat owns (all filed, all OPEN, owner asks from rc.2 on his Pixel):
- T1550 Gear/Method: drop "Who says so ›" (tabSources.ts)
- T1551 sturgeon licence line sits under its fish; salmon/steelhead lines = question for the owner
- T1552 "How to tell hatchery" next to the "Hatchery only" box (GroupCard.tsx, words.ts HOW_TELL)
- T1553 Runs key "Passing through" shows the dash (core/src/mapKey.ts runs.rows)
- T1554 sticky card header shade (options A-D in the ticket; recommended A); owner said again 12-13 it is still hard to tell (see T1558)
- T1555 Facts map key card: small icons, no overlap
- T1556 gauge tap highlights its water (same selection path)
- T1557 Fish seen here rows open the Rules species sheet (same SheetHost / page.sheet, no copy)
- T1558 chip-row chevron on the chips' line (phone)
- T1548 Corridors layer streams use the Satellite T923 paint (phone only; corridors never on web)

The T1545 chat keeps: T1545 (pick → tap card, wt-t1545), T1549 (download progress in the save window: same files), T1506 step 2,
#864 (T1546/T1547). Do not touch ui-native/src/corridors/* or Shell/BrowseHost reachSave.

Owner answers still open (ask by dialog with pictures from the real screen, AGENTS 34d): T1554 look, T1551 salmon/steelhead,
any new look T1555/T1558 need beyond matching the existing key / web.

## Progress (batch B chat, started 2026-12-12 evening MST)
Lanes (`ui` agent type, Sonnet; worktrees ~/dev/personal/wt-b-<lane>, branches feat/<tickets>):
- A regs content: T1550, T1551, T1552 (tabSources.ts, regs/words.ts, waterbook.ts, GroupCard.tsx). Sensitive (W69): Opus review before merge.
- B header: T1554, T1558 (WaterViews.tsx, RegsScreen.tsx, AccessNoticeBlock.tsx).
- C Facts: T1555, T1557 (ui-native/src/info/*, core infoCard.ts; SheetHost reused, not copied).
- D map: T1553, T1556, T1548 (core mapKey.ts, packages/map/*, BrowseHost gauge tap only).
Owner questions to batch: T1554 A-D, T1551 Q1 A-D + Q2 A/B, T1550 "same on other tabs?" (+ any sheet-only content).
State:
- A: PR #873 (T1552 built; T1551 Q1 A-D switch `globalThis.__STAMP_LOOK`, A ships; Q2 not built: stamps need Python lines; T1550 HELD: sheet shows who made each rule, waters, rule titles: ask owner). Sent back for real-device shots + full check re-run. Needs Opus review (W69) then enqueue after owner picks.
- B: PR #874 (T1558 built, last chip truncates; T1554 A-D switch `?hdr=` / EXPO_PUBLIC_HEADER_LOOK, A ships). Sent back: dark options invisible, no content under header in shots, no real-device shots.
- C: PR #875 (T1557 via SheetHost/page.sheet in info/FishSeen.tsx + useFishSheets.ts; T1555 icons 0.7 of map image). Check green. Sent back for real-device shots.
- D: PR #876 (T1553 dashed swatch; T1556 gauge lights own water by item_id via pressCueStore, 0.35 s hold before page = NEW owner question A hold / B at once / C lit on Back; T1548 Look.waterGround, keys follow). Pixel_b shots done; sent back for iOS + T1548 Today.
- Review round DONE: #873 clean (nit: T1552 test literal string, sent to A). #876 T1556: gaugeWaterSections untested on the wrong-water path (CONFIRMED) + no late-async guard in BrowseHost:129-136 (PLAUSIBLE); sent to D, to fix after its iOS job.
- D's iOS job queued in heavy.sh (log scratchpad/laneD/ios-a.log); coordinator watches it. #874/#875 self-check + gate only (W69).
Not yet asked: all owner questions (batch once A/B pictures are real-device).

## State 2026-12-13 ~00:00 MST (for the next chat)
Lanes were spawned from the batch-B chat; worktrees ~/dev/personal/wt-b-{regs,header,facts,map}. Nothing merged. No owner question asked yet.
- #873 (A, regs): Opus review CLEAN; nit (T1552 test literal string) sent. Owes: full check re-run, real-device shots (T1552, T1551 A + D on Vedder), Q1 PNG with real phone row. Q1 PNG (web): scratchpad/laneA/Q1-sturgeon-licence-line.png.
- #874 (B, header): owes T1554 redo (content under header; dark shade step; maybe option E new token), real-device A/D + T1558. PNG: scratchpad/T1554-question-web-then-phone.png (to be rebuilt).
- #875 (C, facts): check green; Android shots done (scratchpad/laneC/fb-*.png, laneC-fb-1-light-{fish,done,rules}.png); iOS run in progress.
- #876 (D, map): review fixes pushed (c7d549baf), check green (laneD/check8.log). Android+web shots in ~/dev/personal/wt-b-map-proof/. iOS T1553 done (ios-b/). ios-f (gauge) + ios-g (corridor) are the LAST iOS tries; if they fail, Android/web stand and the owner is told. Owes T1556 A/B/C PNG in scratchpad/laneD/, T1548 today shot.
Owner questions to ask in ONE dialog batch (pictures in chat just before):
 1. T1554 shade A/B/C/D(/E).  2. T1551 Q1 sturgeon line A/B/C/D.  3. T1551 Q2 salmon/steelhead stamp lines: A yes (needs Python lines in pipeline/deliver/answers/stamps.py) / B Today.
 4. T1550 drop "Who says so" on Gear/Method even though the sheet carries who made each rule, waters, rule titles + exact words? (and the same on other tabs?)  5. T1556 timing: A 0.35 s lit hold / B open at once / C lit, shown on Back.
After answers: write each into the ticket's ## Owner line, delete the option switches (stampLook.ts, headerLook.ts), then `scripts/before_pr.sh --enqueue` from each PR head (clean). #875 and #876 have no open look question except T1556 timing; they may enqueue once proof is in (T1555/T1557/T1553/T1548 are the owner's named looks).

## Update 2026-12-13 00:15 MST (handover)
- #873 (A) at 91beb318a: check green (laneA/check-A9.log), review nit fixed. Phone shots FAILED under load 50-126 (4 lanes + other chats running phones at once). Committed scenarios: app/tools/testbed/scenarios/lane-a-regs.mjs, scenarios-ios/lane-a-regs-ios.mjs; job scripts laneA/android-job.sh, laneA/ios-job2.sh. Only Android "before" exists. Scratch worktree ~/dev/personal/wt-b-before can be removed.
- Lesson: four lanes driving emulators/simulators at once (plus other chats) overloads the Mac and each run fails the others. Run the remaining phone proof ONE job at a time, after B/C/D's current jobs end.
- In flight at handover: laneB-ios6 / laneB-check2 (B), C's iOS run, laneD-ios-f then laneD-ios-g (D: last iOS tries; logs laneD/ios-f.log, ios-g.log). Lane agents may hand back; the new chat restarts or finishes their steps itself.

## OWNER ANSWERS 2026-12-13 ~00:25 MST (verbatim; write each into its ticket's ## Owner line in the lane's PR)
- T1554 (shown A-D web + real Pixel/iPhone A vs D): "This wasn't what I meant.... Only part of header got coloured... Try again"
  → the WHOLE stuck header must take the shade (lane B shaded only from the title down; the back row + Rules/Conditions/Facts/Map
  strip live in WaterFrame, outside its files: include WaterFrame). Rebuild options, ask again with pictures.
- T1551 Q1: "C sub-line" → ship C (smaller, muted, indented under the fish name); delete stampLook.ts switch.
- T1551 Q2 salmon/steelhead stamps: "B Not now (Rec.)" → nothing built.
- T1550: "Keep it but ticket making the sheets better in future" → T1550 closes as keep (no code); new ticket T1559 filed, PR #877 enqueued.
- T1556 (shown web before/lit river): "It opens gauge not river. It should highlight the gauge dot not a river line"
  → rebuild: the tapped GAUGE DOT gets the selection look (not its river). Timing question moot; prove it on web + Android.
## Other state at 00:30
- #876 (D): iOS T1556/T1548 shots failed after the last tries; Android + web stand (tell owner the iPhone gap). T1548 "today" skipped.
- #875 (C): iOS key shot done (laneC/ios/fb-ios-key.png); laneC-ios3 running for the fish sheet; iOS scenario uncommitted in wt-b-facts until it passes.
- #874 (B): laneB-check2 was running.
- #873 (A): needs C shipped + switch removed + T1550 reverted to nothing; real-phone shots owed (run one at a time).

## Round 2 answers (2026-12-13)
- T1554 round 2 → "Tony always also why does on Chilliwack lake the on in x whatever card not have the same color as the other land use ones....?!" → ship A (tint always), drop the switch; lane B finds why the "In Sxótsaqel / Chilliwack Lake Park" chip lacks the land-use colour (fix if mapping, else ask him).
- T1556 ring → "A Ship as shown (Rec.)" → #876 enqueue.
- #873 enqueued (T1551 C, T1550 keep → T1559). #877 merged.
- #875: before_pr --enqueue was refused by the permission check for lane C; owner to run it or allow it. Rules-side iPhone fish shot missing (Android proves it).

## State 2026-12-13 ~10:45 MST
- #873 MERGED.
- #874 (B): A only + park chip `land: "park"` at 5e3df0db1, check rc=0 (11171), enqueued; Pixel shot verified (scratchpad/dev3/android/t1554-android-A-light-t1-top.png). No iPhone park-chip shot.
- #874, #875, #876 all conflicted with main on app/tools/testbed/scenarios/index.mjs (SCENARIOS line, after #873's laneARegs). Merged main in each, kept both entries: #874 ba5c9e361, #876 ab1052225, #875 be1db4b93. Whichever of #874/#876 merges first, the other will conflict on the same line again: same fix.
- #875 still NOT enqueued: waiting on the owner's yes to run before_pr --enqueue.
- iPhone gaps to tell owner: T1556, T1548 unproven; T1557 Rules-side fish shot; lane A shots hide the fish name under the sticky header.

## State 2026-12-13 afternoon: ALL BATCH B PRs MERGED
- #873, #874, #875, #876 merged. #876 was merged with #878 (T1506 Facts window) in Shell.tsx/BrowseHost.tsx: kept both gaugeLit/LatestTap and factsWin/winOpen; full check rc=0 (11193) before push.
- Lesson: when a test-bed SCENARIOS line conflicts, take the UNION of both lists (taking one side dropped factsB once; knip caught it).
- Open: owner asked for licence-line pictures on the other rows (steelhead, salmon group, Shuswap rainbow, sturgeon); lane A (a5984e0d7d68abd2e) shooting to scratchpad/licence-rows/. Ping owner when verified.
- iPhone gaps still: T1556, T1548, T1557 Rules-side fish, T1554 park chip.

## T1563 (owner 2026-12-13: stamp line on every fish that needs one; "Yes and start it"; "Make proper proposals")
- Licence-row shots: only sturgeon draws the line; steelhead / Shuswap rainbow (trout table) and salmon (group, no stamp field) do not. Shots in scratchpad/licence-rows/.
- Ticket T1563 filed, PR #890 enqueued (worktree ~/dev/personal/wt-t1563).
- UI lane (Sonnet) building options A-D in the app on feat/T1563-stamp-lines (wt-t1563-build), web 1280 + Pixel; pictures to scratchpad/T1563/T1563-question-{web,pixel}.png. No PR until the owner picks. Then: ask by dialog, Owner line verbatim, build the pick on both engines, PR + enqueue.

## HANDOVER 2026-12-13 (batch B chat ends here)
Batch B: #873 #874 #875 #876 all MERGED. #890 (T1563 ticket) MERGED.

T1563, owner picked A (dialog 2026-12-13, verbatim "A Sub-line on each row (Rec.)"), written in the ticket's ## Owner on
feat/T1563-stamp-lines (dab4a4881, worktree ~/dev/personal/wt-t1563-build, no PR yet). The branch holds the PROPOSAL build:
- `?stamps=A|B|C|D` (web) / test-bed flags stampsA-C (phone) switch; stand-in data `stampDocsOf` (core regs/licence.ts) +
  `stampProposal.ts` read the licence frame's documents; rides on the page in WaterScreen only. check rc=0 (11248).
- Web picture: scratchpad/T1563/T1563-question-web.png; raw v-*/sh-* shots there.
To ship A (ticket "## Left (Claude)"): delete the switch + B/C; real pipeline emit (stamps on trout rows: stamps.py +
model/trout.py; a Salmon group stamp; contract, generated TS, fixtures) and delete the stand-in; dedupe a stamp shared by two
rows (Shuswap char on Dolly Varden + Lake trout); prove web 1280 + Pixel + iPhone. Phone trap: on the real date (Dec 13) Vedder
has no Trout and char / Salmon fold, and a past link day is refused: the phone needs a dated build or an accepted day param
(scenario app/tools/testbed/scenarios/t1563-stamps.mjs). Lane used n1_pixel_b (5584).

Other leftovers for the next chat:
- iPhone proof missing: T1556 gauge ring, T1548 river sections, T1557 Rules-side fish sheet, T1554 park chip (web + Pixel proven).
- Lane A's iPhone regs shots: the sticky header hides the fish name.
- Ticket statuses for T1548, T1550-T1558 after merge (T1550 points to T1559, open).
- Cleanup after checking each is clean: worktrees wt-b-regs (branch lane-a-licence-rows), wt-b-header, wt-b-facts, wt-b-map,
  wt-t1563 (merged), ~/dev/personal/wt-b-map-proof.
- Lessons: test-bed SCENARIOS / run-ios conflicts: take the UNION. isInMergeQueue=true clears autoMergeRequest (not a drop).

- CLEANUP DONE 2026-12-13: all wt-b-* worktrees, wt-t1563, wt-b-map-proof and the merged local branches removed. Only wt-t1563-build stays (T1563 work).

## RC.3 FOLLOW-UP CHAT (from 2026-12-13 21:18 MST)
- T1563 lane (ui, Sonnet) in ~/dev/personal/wt-t1563-build: ship A only, real pipeline emit, dedupe, proofs. Shots ->
  chat scratchpad /private/tmp/claude-502/s/183468367936/scratchpad/T1563/final/. Then: W69 second review, before_pr --enqueue.
- iPhone proof lane (ui, Sonnet) in ~/dev/personal/wt-ios-proof-b, branch test/batch-b-ios-proof (lane-a scroll fix 0bf9791a7):
  run 1 via heavy.sh ios-proof-b; run 2 = T1556 with GAUGE_XY. T1557 Rules-side = facts-b-ios fb-ios-rules.png.
  It touches .../scratchpad/iphone-free when done; the T1563 lane waits on it for the iPhone.
- Statuses: PR #897 (T1552 IN REVIEW, T1551/T1557 IN PROGRESS for iPhone shots, T1555 DONE; T1550/T1555/T1556 archived).
  After the iPhone shots: T1551, T1557 -> DONE; T1548 stays IN REVIEW (owner look).
- Worktrees wt-b-*, wt-t1563, wt-b-map-proof: already gone before this chat (git prune clean). Remove wt-batchb-status after #897.
- 2026-12-14 ~00:00 MST, T1563 owner answer (dialog, picture Vedder Jan 15 salmon CLOSED TODAY with the stamp line): salmon
  stamp line → "A Only when keepable (Rec.)": show it under the Salmon head only on days some salmon may be kept (as trout
  rows). To write into tickets/T1563 ## Owner once check8 ends; then build it (stamps.py salmon_stamps gate on keepable).
- T1563 state: branch pushed at 3601e3608 (no PR yet). W69 review done: nothing blocking; also (not kokanee) added without
  the stored rule (licence.ts checks it), spec text lacks salmon_stamps / row stamps, no golden carries a real stamp
  (trout-refresh step 3: re-anchor humphrys-jul15). Pixel/iPhone proofs still owed; batch-B iPhone run 2 waits on the sim.

## HANDOVER 2026-12-14 ~00:10 MST (rc.3 follow-up chat ends here)
T1563 — PR #900 (feat/T1563-stamp-lines, head 980a317e1, worktree ~/dev/personal/wt-t1563-build). NOT enqueued yet.
- Owner 12-14: salmon line "A Only when keepable (Rec.)" → core salmonStampsFor (keep.ts), WaterScreen passes it; tests in
  keep.test.ts. In the ticket's ## Owner. The split-steelhead ask was taken out (pick A: "a stamp shared by two rows said once").
- W69 review (Opus) done: nothing blocking (notes in PR body).
- check9 (scratchpad/T1563/check9.log, heavy t1563-check9) was running at handover; check8 had 2 fails, both fixed since
  (trout import guard; StampLines passes in the render project, 3191/3191).
- Proofs: web 1280 done + looked at (scratchpad/T1563/final/*.png, q-*.png). Pixel: t1563-pixel9 queued on lock 1 (fresh
  APK --local, TESTBED_LOCAL_HOST=127.0.0.1 PORT=39317 + adb reverse inside the command; T1563_DATE=2027-01-15) → final/pixel-run9.
  iPhone: not started (needs a sim build with EXPO_PUBLIC_DATA_BASE=http://localhost:39317 and TESTBED_MAPBOX_NEW_USER=<reason>
  — owner OK'd spending Mapbox users on tests 12-05; scenario scenarios-ios/t1563-stamps.mjs untested).
- Local servers for the proofs (lane-started; stop when done): tiles :39317 pid in scratchpad/T1563/tiles.pid, web :39218 web.pid.
- Then: before_pr.sh --enqueue from the PR head (clean).
T1566 filed (trout golden drift: Skeena Sedan Mill limit words 5→1 etc. on a refresh from today's data; humphrys re-anchor
to line 360853502). Unexplained; not in #900.
Batch B iPhone: T1548 PROVEN, T1554 PROVEN (run1), T1557 PROVEN (run2 fb-ios-fish.png: Facts Kokanee row → species sheet).
T1556 NOT proven on iPhone after 3 tries (no gauge dot at the camera centre); shipped on web + Pixel — stop. Vedder sturgeon
line (lane-a): run2 hit C3's paused map (void); run3 (ios-proof-b3) was running at handover → ios-b/run3. PR #898 holds the
scenario fixes (not enqueued). After: T1551/T1557 → DONE (+archive) in a docs PR; remove wt-ios-proof-b after #898.
Emulator locks: 5580 = lock 1, 5584 = lock 4 (C2 12-13). C3 runs the paused-map guard only when no staging device run is on.
