# 0.12.1 UI chat — restart page (started 2026-12-10 evening, MST)

Read AGENTS.md (34c/34d), tickets/T1411-release-0-12-0-mapbox-and-satellite-first.md (0.12.1 paragraph),
tickets/T1493-files/plan.md (owner 12-11 order line; on main once #794 merges), and load the ui-change skill.

## Owner's order (12-11)
"ui can just focus on getting all proposals needed first then in a big sweep it can implement them then we can do a
test internal release for me to look at with the new sped up release for internal? that way it will test that too for
testing."
1. Scope list of open UI tickets for 0.12.1 → owner confirms (scope freeze).
2. Each ticket needing a pick: 2-4 options built in the app, shot from the real screen, web + phone Mapbox; `ui`
   agent lanes; batched question dialogs; answers into each ticket's `## Owner` line the same turn.
3. All picks in → THIS CHAT ENDS. Owner 2026-12-10: "this chat should only build the proposals. then the
   implementation of chosen proposals will be a new chat". Hand over: picks in tickets, proposal branches, a prompt.
4. One internal rc (`make rc`) on the sped-up data build from the T1493 step 13 chat. Prod is the owner's.

## Standing rules
- Heavy jobs (emulators, simulators, full suites) only via scripts/heavy.sh; the step 13 chat runs full data builds
  at quiet times: give its heavy slots back when it asks.
- Emulators: n1_pixel_mapbox + n1_iphone_mapbox (reinstall only, never erased); n1_pixel_b port 5584, lock 4.
- Sub-agents: `ui` type, model passed (Opus where an angler answer can change, Sonnet else).

## State
- Step 1 DONE 2026-12-10: scope frozen, owner "D: A plus coordinates": tickets/T1411-files/ui-0.12.1-scope.md (#795).
- Step 2: proposals, web first (owner 12-05; AGENTS 34d), phone shots only for phone-only tickets. Four `ui` lanes,
  each its own worktree, own ports, branch `proposal/0121-<lane>` pushed (no PR):
  P1 Rules page (Opus): T1494 T1496 T1512 T1513 T1514 (+ T1495 checked on the same screen). Ports 40217/40218.
  P2 Map chrome (Sonnet): T1497 T1504 T1498 T1483/T1488 T1510. Ports 40227/40228.
  P3 Water, Facts, charts (Sonnet): T1489 T1507 T1508 T1509 T1511 T1515 T1517. Ports 40237/40238.
  P4 Phone satellite, spot, coordinates (Opus): T1502 T1503 T1505 T1476 T1482. Ports 40247/40248.
  Each lane writes one labelled PNG + one question file per question to
  /private/tmp/claude-502/s/357184303916/scratchpad/proposals/<lane>/ (move to tickets/<T>-files/ at handover).
- 2026-12-10 22:30 MST: 28 questions asked in 7 dialogs. Answers are in each ticket's `## Owner` line (PRs #798-#803).
  Final picks: T1498 Key B (no word under 360 px; word in ink, not purple); T1510 B; T1488/T1483: the whole-water
  button goes; T1483 his own Map tab design, variant A (fixed 236 px panel, "Flows into X" asks in a sheet, place
  in the top bar); T1482 A, formats C; T1494 C; T1513 A; T1507 A; T1509 A (+ the bold line takes a single model's
  colour); T1511 hint A, span A, range C; T1515 A; T1512 A.
  Still open (follow-up rounds running in the same lane agents):
  - P2 r4: folded credits button with no solid fill (T1497/T1504: fold B).
  - P1 r2: T1514 polish of A; T1496 short folded Sources.
  - P3 r2: T1489 colour-coded tags (fold at large text, B); T1508 source text folded; T1517 short labelled rows.
  - P4 r2: T1502/T1503 where satellite saving lives; T1505 Close-up + Sharpest (why z16+ saved 0 packs),
    previews, space; satellite text-credit licence; T1476 info pane.

## State 2026-12-10 ~23:10 MST
- Q29-Q38 recorded (#804, enqueued). Final now: T1502/T1503 map button + Layers row → one satellite place; T1505 A layout (Sharpest open); T1476 A (prediction-ready); T1496 B; T1489 A in the map's land colours; T1508 A; T1517 C.
- Round 3 running: P4 T1505-r3 (does minZoom 10 + maxZoom 18/∞ save z16+? owner's quoted claim); P2 T1497-i3 (centred i in a square outline); P1 T1514-r3 (big Open/Closed inline with the bar, no legend when one kind); P3 T1489-r3 (map colours, picture only).
- Build-chat notes added: app-dev.sh must serve web fonts (P1/P3 shots used a serif fallback); B.C. SYNOPSIS badge wider than its words on web; delete P3's accessLook.ts, runsTextWords.ts, chartLookWords.ts with proposal.* and devColours.ts.

## State 2026-12-10 ~23:55 MST
- Recorded Q39-Q44 (#805-#808). Final now: T1497 one-tone square "i", ink on map / white on satellite (`?p2fold=g`, p2 head b46ee0fc5); T1489 A in the map's own tokens (p3 head 24d8b4ff2); T1505 Sharpest out for now, Close-up + the less detailed level(s) (CONFIRM with owner whether "less detailed options" brings Standard back); T1522 filed (legacy offline method). Measured: maxZoom 15/16/18/127 save identical packs at Chehalis, Granville Island, New Westminster.
- Only open pick: T1514 (round 4 running in P1: per-block date dropped, big answer aligned with the bar). Ask in the morning.
- Then: move PNG/md into tickets/<T>-files/, write the implementation chat's handover page + prompt.
- Build-chat notes: P3 left 11 failing tests on today's wording (DonorPanel, P16 whole-lines, donor reading, T1358 amber chip) to rewrite with the picks; dropping the key on one-kind bars overrides T1372 A1 (owner asked for it).

## State 2026-12-11 (final): CHAT CLOSED
- Q45 T1505: Close-up + Standard (#809). Q46 T1514: A, with C's two lines when the bar is squeezed (#810). #804-#809 merged.
- All picks are in. The proposal pictures and notes are in tickets/<T>-files/0121-proposals/ (#811).
- Handover: release-0.12.1-ui-build.md (the build chat's restart page and picks list).
