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
- Done 12-11: owner answers + picks (#819 #821), built looks (#822: T1258 chip, T790 About foot note, PausedMap);
  lanes chat's #824 wired the card; phone shots found T1537 (#840). Picks + words are in the T1386 / T1413 Owner lines.
- 12-11 REOPENED for T1537: owner on the pictures: "the small maps when text is big overflows instead we should
  have a smaller pop up for the small maps just saying it is paused." (in T1537 Owner). Fix lane (ui, Sonnet) in
  ../wt-0121-rest-fix, branch fix/T1537-paused-card: compact notice on MiniMap (icon + title, every text size),
  fish switch + Layers/locate/download hidden while held, phone re-shots → scratchpad/phone2/combined.png, one PR
  not enqueued. Then: check, send pictures, enqueue, remove wt-0121-rest-{fix,shots}, close.
