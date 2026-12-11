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

## What each one is (read 12-11)
- T1300 T1265 T1135 T1144 T1193: DROPPED, folded into T1493 (folded.md); T1493 waves 1-3 merged most of it
  (#745 #755-#761 flakes, #758 frozen review fixtures, Makefile front door). Work = audit each named item against
  main, fix what is left, else record it done in folded.md.
- T1141: dependabot.yml exists but only github-actions (no pnpm / pip / gradle groups); no AGENTS policy line;
  CodeQL first results unread as tickets; root `app/package.json` still pins fflate 0.8.2.
- T1376 pan lag, T733 Run timing first open (170-220 ms, goal 100; leads: 3 style composes, flow decodes, Facts tab
  mount), T1154 owed device bench + before/after pictures. Perf only, no look change. Emulators via heavy.sh.
- T1462: `release/manifest.py` tiles_compatible from published manifests, not local folders (picked A). Sensitive.
- T1413: holding list of ~15 one-liners (tests, rulings, checks); looks: T1258 EffectChip "upcoming" (review tool),
  T790 About "not affiliated with the government" sentence; owner rows: T790 item 9 continuation links.
- T1386: worker counts Mapbox use + warns via FEED_NOTIFY_URL + kill switch. Found 12-11: Mapbox bills a phone
  monthly user for VIEWING a map (docs.mapbox.com/android/maps/guides/pricing), not only Mapbox tiles, so turning
  satellite off does not stop the charge. Kill-switch meaning is an owner question before any picture.

## Plan
Phase 1 (this chat): owner questions + UI proposals (web first, `ui` agent, options built in the app).
- Q: T1386 go + what the kill switch does; the warning marks; T1154 margin (unchecked since 11-25).
- Proposals: T1258 chip, T790 About sentence, T1386 switched-off screen (after its answer).
Phase 2 (maybe a new chat): 4 lanes, disjoint files, one review agent at the end, merge queue.
- A Opus perf: T1376 + T733 + T1154 bench (app/packages/map/src/native/**, testbed benches). Watch the UI chat's
  (c) MapCredits literals in map/src.
- B Sonnet tooling: T1141 part, folded-ticket audit, T1413 tool lines (T1097 T1079 T1367).
- C Opus answers: T1462 + T1413 data/ruling lines (T1000 T931 T1246 T790-3 T862 T1301).
- D Sonnet: T1386 worker + kill switch (app/workers/feeds/**; app side after lane A).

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
