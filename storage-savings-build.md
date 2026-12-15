# Storage savings build (T1584-T1591) — restart page

Owner picks 2026-12-14, verbatim: "C: B + big changes"; "Drop basemap's copy (Recommended)"; "All data changes in rc6 but
it isn't a rush doesn't need to be done tonight". Measurements: tickets/T1576-files/savings.md.

## State 2026-12-15 ~11:45 MST: the build is finished
All storage PRs merged, every merge sha sent to the release chat (C7, "0.12.0 rc.6 release"):
#950 T1591 0f9277566; #955 speed 0425767f3; #961 T1585 80c709c8d; #951 T1584 b91474299; #964 T1587 picks c411acd7c;
#965 coho 045ce9f33; #962 basemap c+f+g c9ed723e7; #967 T1584 step 2 32e452ccb; #968 fonts a9daf607f; #969 T1586 water
78c94bae4; #966 atlas b+e 449da8dee; #983 T1590 step 1 63c458a3a; #984 T1590 step 2 5a7f83f16.
#985 (enqueued): T1584-T1587 + T1590 rows DONE. #971 T1581 DONE d2f11c413. T1598 ticket #970 merged; C7 owns T1598.
T1590 W69: second Opus review MERGE AFTER FIXES; 7 items fixed + my sweep finding (claims kept) fixed before enqueue.

## Left (not this chat's unless asked)
- T1590 device checks in C7's rc.6 pass: a real phone (an emulator claim is a cross-filesystem copy), iOS, a kill
  mid-claim. Trade-offs told to C7: a shared file damaged on disk breaks the rollback set too; no downgrade path.
- T1588: the owner picks a codec (zstd -28.7 MB measured), then a lane builds the tile reader. T1589 POSTPONED.
- If #985 turns red or conflicts: fix and re-enqueue (watch checks AND mergeable).
- Worktrees and local branches of this build removed; wt-notes-c7, wt-rc6-trial, wt-store-shots are other chats'.
