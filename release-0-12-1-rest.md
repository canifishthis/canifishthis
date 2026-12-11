# 0.12.1 rest (non-UI items) chat: restart page (started 2026-12-11)

First read AGENTS.md (18, 34c, 34d, W46-W49, W69), the 0.12.1 paragraph of
`tickets/T1411-release-0-12-0-mapbox-and-satellite-first.md`, `tickets/T1493-files/plan.md`, and the UI chat's page
(`git show origin/notes:release-0.12.1-ui-build.md`): it owns T1494-T1517, build 53 feedback, and the plain fixes
T1481 T1484-T1487 T1491 T1499 T1471 T1500 T1501 T1506 plus its follow-ups (b) waterPlace (c) MapCredits literals
(d) badge width (f) iOS add-spot Next. Never touch those; say so on a file clash.

## Scope (owner 12-11)
T1300 T1265 T1135 T1144 T1193 T1141 (0.12.1 part) T1376 T733 T1154 (bench) T1386 T1413 T1462.
Owner 12-11: "aim to do UI changes first with proposals then we might make a new chat to implement ui and do other
items depending on chat size".

## Split (owner 12-11)
Lanes A-D (perf, tooling, T1462 + T1413 data lines, T1386 worker/switch) run in the lanes chat, page
`release-0-12-1-lanes`. THIS chat owns only the three looks: T1386 paused card, T1258 chip, T790 About note.

## State
- 12-11 ~10:15 MST owner answers (recorded in tickets, PR #819 docs, enqueued):
  - T1386: random install id (privacy policy + store data-safety change: sensitive, W69); marks 25/50/75 %;
    kill switch three steps: 1 satellite + offline saves off, 2 new installs no map, 3 all phone maps paused with
    a notice; offline phones keep the last answer; no MapLibre fallback until needed. His idea: the install id is
    a "certificate" handed out per new download.
  - T1154: margin 10 % everywhere (also the pass mark for T1376 / T733).
  - New T1524: each release build carries a speed report on GitHub (compare with the last release, sanity checks).
    Goes into lane A.
- Proposal lane (ui agent, Sonnet) running: branch proposal/0121-rest, worktree ../wt-0121-rest-prop, web only:
  T1386 paused notice (?p1386=), T1258 EffectChip upcoming, T790 About "not affiliated" sentence. Pictures in
  scratchpad/props/ (session scratchpad, not durable). Then: one A-D question per look with the PNG in chat.
- Intake worktree ../wt-0121-rest-intake (branch docs/T1386-owner-answers, #819): remove after it merges.
- 12-11 SPLIT (owner: "can i start it and just leave this chat running?" → yes): a new chat runs lanes A-D now
  (its page: release-0-12-1-lanes) WITHOUT the three looks. THIS chat keeps only: the three proposals
  (T1386 paused notice, T1258 chip, T790 About sentence), the owner's picks, then building the picked options
  (phone pictures after) in one small PR on top of lane D's seam (lane D ships a plain placeholder for
  "map paused / no map for new installs" and names it in its PR).
- 12-11 ~11:20 owner picks (PR #821, docs, enqueued; #819 merged): T1386 card A with three lines ("The map is
  paused." / "Maps cost us money when many people use them. We paused it to keep this app free." / "Rules, lists
  and water pages still work."; step 2 first line "This app has no map for now."); T1258 amber "upcoming";
  T790 C foot note on About (the disclaimer's "not affiliated" sentence goes). Pictures scratchpad/props/.
- Build lane (ui, Sonnet) running: branch feat/T1413-picked-looks, worktree ../wt-0121-rest-build, ONE PR, not
  enqueued. The card is a component only; it is wired into the map after the lanes chat's lane D adds the paused
  state (then phone pictures of the card). Also checks whether tools/seo/site.test.ts fails on main.
- Clean up after: worktrees ../wt-0121-rest-picks (#821), ../wt-0121-rest-prop (proposal branch, keep until built).
- 12-11 ~12:10 #822 (feat/T1413-picked-looks, head 17c33ca2c) checked and ENQUEUED: T1258 chip + undated rows "in
  force" (matches core inSeasonOn), T790 About foot note, T1386 PausedMap (core PAUSED_MAP_WORDS) NOT wired.
  Pictures scratchpad/built/. Left for this chat: wire PausedMap when lane D's paused state lands (lanes chat),
  then phone pictures (Android + iOS) of the card; docs/ios/APP-STORE-SUBMISSION.md keeps the old "not
  affiliated" wording (owner 12-11: "i think it has same meaning so okay?": leave it; store listing uses it too). Remove worktrees wt-0121-rest-{picks,prop,build}
  after merge (prop branch kept as reference until the card is wired).
- 12-11 (after VS Code restart): lanes chat's #824 wires PausedMap (MapScreen + MiniMap via useHeldStep; Key +
  fish buttons hidden; checked, matches the picks). #824 was OPEN, auto-merge not armed. This chat waits for its
  merge, then shoots the card on Android + iOS (heavy.sh; step 3 and step 2, light + dark), then closes.
- 12-11 CLOSED. #824 merged (card wired). Phone shots done (scratchpad/phone/phone-paused-combined.png, sent to the
  owner): fine at normal text; bugs filed as T1537 (#840, docs, enqueued): water-page card overlaps at largest text,
  fish switch still shows; Layers/locate stay (default: hide). n1_pixel_mapbox may be at font scale 2.0. Kept for
  T1537: worktree ../wt-0121-rest-shots (uncommitted paused-shots scenarios) and branch proposal/0121-rest.
  Nothing else open in this chat; T1537 goes to the lanes chat or the next one.
