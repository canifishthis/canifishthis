**2026-12-18: superseded. The Mac starts at mac-ready.md (git show origin/notes:mac-ready.md).**
# cloud-handoff: tonight's cloud work for 1.0.1 (2026-12-17), for the Mac (1.0.1 orchestrator)
Start here. Every PR below is for 1.0.1 (T1606), opened UNARMED from the cloud; none is enqueued. Arm with
`scripts/before_pr.sh --enqueue` and watch the queue (cloud cannot). CI is the authority; the cloud ran only
`before_push.py --no-tier` + touched tests. Every code PR below has its one independent review posted (COMMENT reviews).
Dawson, 2026-12-17, verbatim: "Ideally a lot of prs shouldn't need Mac follow up tho. Any issues would be discovered later"
and "As long as we split our work properly". So: arm group 1 as is; phone checks go to the release pass, not before arming.

## 0. What the cloud did not run (one list, 2026-12-17)
tickets/T1600-files/cloud-mac-checks.md (PR #1089): before merge, at the next data build, release pass (shared / web
app / mobile app), full tier. Cloud rules: docs/runbooks/cloud-sessions.md "Cloud rules". Next release is 1.1.0.

## 1. Arm now (reviewed, nothing left before merge)
- #1068 MERGED 2026-12-17 (Dawson armed it). Docs: all nine regs audits + docs/research/regs-audit/SUMMARY.md (T1616-T1624 kept, one per region).
  Replaces #1048, #1050-#1058 (closed, not merged). Report only: no fixes, no data/ change.
- #1059 T1125 one-bank closures (W69 review: "OK to arm"). Dawson picked "A: show nothing (today)". Later, not
  blocking: item 4 device walk; item 6 only once the bundle log prints `polygon_reach`.
- #1061 T1609 + T1612 (review: "good to merge"). Then delete branch claude/project-thread-0ldjw8 (the other
  attempt at the same two tickets, no PR; do not merge it). Optional nits: one line on `part=` in startLink.ts
  header (T369 reading); T1612 ledger commits "—" -> 1038190d1. Later: phone check of ?regs=X&part=1.
- #1062 T1465 web words, Dawson's pick B (review: "OK to arm once CI is green"). Optional nit: App.tsx:722 use
  `onRetry={reloadPage}`. Still open, not in this PR: the More tab's too-old notice on web keeps the phone words.
- #1064 T1461 START_DONE_MS 1.5 s (review: no blockers). Later: phone check on a slow picture to tune 1.5 s.
  T1601 stays OPEN: Change is still live (Conditions picker), so the ticket's premise is stale. Dawson, 2026-12-17
  (relayed), verbatim: "not sure". Leave it open; nothing to do tonight.
  T1380 UI part: needs the pipeline step on the Mac (highlight box).
- #1065 T1306 + T1338 + T1100 item 3 (review: good to merge). The licences page moved to /open-source (4701b5621),
  outside the text/plain `/licences/*` block: after the first staging deploy, check /open-source renders as a page.
  Leave branch claude/project-thread-gpg6bh unmerged. Dawson to confirm the More row list (T1306 "Owner") and say
  whether the website keeps the "Offline data" prefetch line.

## 2. Needs the Mac before arming (the one real Mac PR)
- #1063 T1510 + T1469 (review: OK). T1469 changes what the map draws: rebuild tiles, measure the z12 tile size
  (AGENTS 42; T1438 says z12 is already the heaviest), shoot the six T1324 spots z11-z16 (web + both phones),
  T1510 phone pictures, then Dawson picks the T1469 look; arm after. If that waits long: split T1510 (+/- rule,
  credits chip) into its own PR and arm it alone.

## 3. In flight in the cloud
- Thread "Release tonight's PRs to staging web" (staging web RC of tonight's PRs). No v1.0.1 rc tag exists yet
  (latest: v1.0.0). Read its restart page on notes if it saved one.

## 4. Mac-only work for 1.0.1 (unchanged, cloud never touched it)
T1594, B5 (T1549, T1582, T1595), B6 (T1576, T1445: #1060), B7 (T733, T1506), B8 (T726: #1066, T1261, T1014), T1415.
Then data build phase 2 (T883/T1196 riders), the full tier through heavy.sh, the staging web release. Prod is Dawson's.

## 5. Questions for Dawson (none answered yet)
- T1601: he answered "not sure"; it stays open until he decides.
- T1306: confirm the More row list; keep the website's "Offline data" prefetch line?
- T1469: pick the big-lake name look (after the Mac's pictures).
- Regs audit (SUMMARY.md "Open questions"): Buttle Lake / Cameron River T19 climb (R1); Alouette T19 vs T18 (R2);
  Whiteswan outlet open dates (R4); Hotnarko vs T8's example (R5); Shannon netted part (R8); should an undrawn
  "in part" closure at least say "closed in part"?
