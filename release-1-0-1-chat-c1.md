# 1.0.1 orchestrator chat c1: restart page

Scope: tickets/T1606-release-1-0-1.md (frozen). State lives there and in docs/agents/STATUS.md.
The orchestrator only orchestrates: no code, no review rounds of its own.

## Owner words (2026-12-16, verbatim)
- "we want 1.0.1 to also have the webapp fixes. and we will only release to wbeb initially"
- W69: "Yes, one Opus each (Rec.)": T1140 and the T883/T1196 data line each get one independent Opus review.

## Lanes started 2026-12-16
- A (ui, Sonnet): T1607 desktop web sheets, Esri credit first; options as pictures to the owner.
- B (ui, Sonnet): one ticket per agent. T1593 running; then T1598, T1594, T1415 (T1594 and T1415 need the emulator).
- C (ui, Opus): T1140 landing A, pictures to the owner before the final PR.
- D (Sonnet): T1605 full tier red, then T1365 web crash kinds.
- Added: B gets T1415; D gets T558 item 4, T1164 item 5, T1074, T1166. Data build riders (Opus): T1473, T1520, T1280, T1126, T1164 items 2-3.
- Not started: T1493 (own lane), T883/T1196 data line, the rest of A/B/D in T1606.

## PRs
- #1006 T1606 owner lines (W69, web first): merged.
- #1007 T1606 patch additions + ROADMAP stage 2: merged.
- #1009 T1608 DROPPED (owner: "i couldnt reproduce the weird streams lines through lakes in satellite. so it is okay"): enqueued.
- T1605: owner picked "Apply T941 in test (Rec.)" and "Raise to 12 ms"; lane D has 3 commits, rebasing, PR next.

## Open owner asks
- none. Owner 12-16: phone items ship to the app later, after web prod and his review; "anything we think is good in patch can go in".

## Next
Collect the lane reports; show the option pictures with one batched question; start T1493 and the data line.

## Restart 2026-12-16
A session restart stopped lanes A, C and D; all three were resumed by message (worktrees wt-t1607-*, wt-t1140-*, wt-t1605-*).
