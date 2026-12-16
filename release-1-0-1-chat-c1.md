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

## Later 2026-12-16
- T1140: owner picked "B: first part + list". #1010: W69 Opus review said merge after fixes (regs view kept in the address on reload/share; same start on phone and web; tidal-part test); the lane is fixing, then re-arms. part= web/phone difference → a 1.0.2 ticket.
- Data line: #1013 (T1196, MacMillan Creek p2 side ends) in W69 Opus review, not armed. T1520 + T1474 already live (close T1520). Owner picks needed: T1473 (wording; options being built), T1126 (130 waters), T883 item 2 (the Other fish sheet steps). T1280/T1164 not done.
- Phase 2 (after #1013, on the release branch): fast-fail; heavy.sh build --hold-latest; release --staging --dry-run --rehearse-follows; release --staging. Expect an empty binding diff; answers diff = MacMillan p2 only.
- T1593 DONE (#1012, #1016). The 441 unreadable corridor waters are being filed as a new ticket by lane B, which then does T1598.
- T1196 #1013: review fixes in, enqueued. T1520 closed (#1014).
- T1473: owner "say inside if it is onyl one on that stream inside it if multiple parts are then use current name". The data-lane agent is building it UNARMED; it gets one Opus review (promised with the data line).
- T1607: items 3-6 in #1019 (queue). Owner picks: sheets "B: right side panel (Rec.)", Rules menu "C: sticky side nav". Lane A is building them; it closes T1607 after both PRs.
- Still open: T1140 review fixes (#1010, the lane re-arms it), lane D (T1605 → T1365 → additions), T1493 not started, the T1126 and T883 item 2 picks, then phase 2 (data build → staging web).

## State, evening 2026-12-16
- DONE: T1140 (#1010, #1022), T1593 (#1012, #1016), T1598 (#1020, #1024), T1520 (#1014), T1608 DROPPED (#1009), T1607 items 3-6 (#1019).
- In the queue: #1013 T1196, #1021 T1473 (17 of 78 parts; T1473 stays open for Will Creek), #1023 T1493 staging gate-log, #1027 T1493 other gate-logs (reviewed, armed).
- New tickets: T1609 (part= web/phone), T1610 (441 corridor waters, owner), T1611 (T1140 leftovers), T1612 (header vs map part count), all 1.0.2/stage 4.
- Running: A builds the T1607 picks (sheets B, menu C); B on T1594 (emulator repro); D on T1605 → T1365 → additions; the data lane builds the T1126 + T883 item 2 options for one batched ask.
- Owed: the T1493 docs PR once #1023 merges (the T1493 agent has the text). Not started: T1415, T1582, T733, T1506, T1445, T1510, T1461, T1469, T1475, T1426, T1338, T1306, T1601, T1549, T1100, T1380, T1125, T1465, T726, T1576, T1595, T1604, T1525, T1527, T1261, T1014.
- A queued PR shows autoMergeRequest null; check `isInMergeQueue` with gh api graphql, not `auto`.

## State, night 2026-12-16
- Merged since: #1013 T1196, #1021 T1473, #1023 T1493 step 1, #1028-1030 (T1166, T1607 done, T1365 cause), #1033/#1035 T1475 DONE, #1011/#1015/#1018/#1025 lane D.
- Owner picks: T1126 "C: one line, 2 blocks (Rec.)"; T883 item 2 "B: Python steps + region (Rec.)".
- #1032 T1126: review says merge; the lane adds the changed-parts list (T1126-files), then enqueues.
- #1034 T883: review HIGH. On 29 Zone B LW+MW rows the shared "So:" line sat under a rail with a different answer. Fix: per-rail answers unless all agree. Then shots of the multi-rail look go to the owner for a 34d pick before merge. UNARMED.
- #1027 T1493 step 2: rebased, checks running; #1031 docs enqueued. "fix in #1027 (in review)" → "fixed in" once it merges.
- Running: A T1465 (unarmed, gets one review); B T1594 (emulator repro); D T1365 fix in a browser → T1604 (unarmed, review) → T1525/T1527 → close T1605 after the full tier (b7ksysyzy).
- Watch PRs with gh api graphql (isInMergeQueue + statusCheckRollup): two PRs sat red and unqueued for hours.
