# 1.0.1 orchestrator chat c1: restart page (handover to c2)

Scope: tickets/T1606-release-1-0-1.md (open to patch-worthy items, owner 2026-12-16). Roadmap stage 2.
The orchestrator only orchestrates: lanes, short briefs, reviews it launches, merges through the queue, this page.

## Owner words (2026-12-16, verbatim)
- "we want 1.0.1 to also have the webapp fixes. and we will only release to wbeb initially"
- "these should also go into app later if they effect app. maybe we should add more too. anything we think is good in patch can go in but we wont release app yet until it goes into prod after review. however we can start on other items"
- W69: "Yes, one Opus each (Rec.)" (T1140 + data line). In c1 every regulation-answer, gate, CI and deploy PR got one review.
- Picks: T1140 "B: first part + list"; T1473 "say inside if it is onyl one on that stream inside it if multiple parts are then use current name"; T1607 "B: right side panel (Rec.)" + "C: sticky side nav"; T1126 "C: one line, 2 blocks (Rec.)"; T883 item 2 "B: Python steps + region (Rec.)", then "Ship as built (Rec.)"; T1605 "Apply T941 in test (Rec.)" + "Raise to 12 ms"; T1613 "B: centred dialog"; T1608 dropped ("i couldnt reproduce…").

## DONE / merged
T1613, T1140, T1473 (open only for Will Creek), T1475, T1593, T1598, T1605 (full tier green), T1607, T1520, T1196, T1126, T1074; T558 item 4, T1164 item 5, T1166 (PARTIAL: weekly run), T1493 step 1 (#1023).

## In flight at handover (check each with gh api graphql: isInMergeQueue + statusCheckRollup, never `auto`)
- #1034 T883 item 2; #1036 T1365 fix (ticket PARTIAL: feeds-worker deploy + 7 days of reports); #1037 T1527; #1039 T1525; #1040 T1604 (reviewed, fixed); #1041 T1465 (reviewed, fixed); #1042 T1605 close; #1027 T1493 step 2 (reviewed); #1031 T1493 docs (after #1027 merges: "fix in #1027 (in review)" → "fixed in #1027").
- T1613 DONE (#1044, #1045; worktrees removed).
- T1594 (offline satellite): emulator repro on 5580; cause unproven (suspect: the saved-photo tile address vs the stored region). Worktree wt-t1594-t1594-offline-sat.

## Open owner asks
- T1465 web wording: a web reader refused as too old sees the phone's "Update the app to get new regulations", with no button. Build 2-4 options (e.g. "Reload the page…" with a Reload button) and ask.

## Not started: 8 batches (owner: "combine the items then into similar ones to reduce pr churn"; T1606 Work 1a, #1046)
One lane + one PR per batch, one close PR per batch. B1-B3 first (web-visible).
B1 regs page (ui): T1461, T1380, T1601, T1426 item 4. B2 More + notices (ui): T1306, T1100, T1338. B3 map (ui): T1469, T1510, T1415.
B4 one-bank closures (Opus, reviewed): T1125. B5 downloads + storage (phone): T1549, T1582, T1595. B6 app size: T1576, T1445.
B7 phone speed: T733, T1506. B8 platform + store: T726, T1261, T1014 (owner copy). T1280, T1164 items 2-3 are left out.
All in-flight PRs from c1 merged (checked 12-16 night). T1493 owes "fixed in #1027" in its ticket.
Then: data build phase 2 (on the release branch: fast-fail; heavy.sh build --hold-latest; release --staging --dry-run --rehearse-follows; release --staging; expect an empty binding diff), then the staging web release. Production is the owner's.

## New tickets for later
T1609, T1610 (441 corridor waters, owner decision), T1611, T1612.

## Lessons from c1
- A red or conflicting PR sits OPEN for hours: poll gh api graphql after every enqueue.
- Lanes hand back early; tell them to finish and report once. Never pipe a gating run into tail.
- Lanes collide on dev ports 39217/39218: brief a free port.

## Split with the cloud (owner via the cloud chat, 2026-12-16 night)
Owner, verbatim (relayed): "can you tell that chat to do all the mac items tonight and then we will start other items in cloud?"
- Mac (this chat, tonight): T1594 (5580), B5 T1549/T1582/T1595 (n1_pixel_b 5584, lock heavy-job-4), B8 T726/T1261/T1014 (iOS sim; T1014 owner copy parked), B6 T1576/T1445, then B7 T733/T1506 + T1415 on 5580 after T1594.
- Cloud (see origin/notes:cloud-plan.md): B1-B4, T1465 web words, T1609, T1612, the regs audit. Cloud PRs open UNARMED; a Mac chat reviews (W69) and arms them.
- Data build phase 2 + staging web release: Mac, after the cloud batches (B4/T1125 may change pipeline data).
