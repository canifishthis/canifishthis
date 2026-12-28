# T558 — Feeds worker: a failed state read is not written back empty; the owner hears when crons, backup or email stop; queued reports are not lost

Status: PARTIAL — afbdaf2d2 (W3 reads), 924221934 (W8 + item 5), dd7032d6c (W9), 026ca775b (W13 etag), 069d61d45 (item 3 channel), e777f33e8 (item 2 daily jobs watched), cb1ac2397 (item 6 no window), 306056ce9 (item 4 worker half). item 4 app half cbe329ae9 + refused reports kept (cloud PR); item 7 built (cloud PR); left (Claude): item 2's outside heartbeat (a second worker), item 4's screen for refused reports, item 7's leftovers, item 8 (report/3 locator).

Holds the feeds-worker-audit family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T558 | Feeds worker: a failed state read is not written back empty; the owner hears when crons, backup or email stop; queued reports are not lost | PARTIAL — left: outside heartbeat, item 7's leftovers and 8 | afbdaf2d2, 924221934, dd7032d6c, 026ca775b, 069d61d45, e777f33e8, cb1ac2397, 306056ce9, cbe329ae9 | data pipeline review 2026-11-09 (verified); rank 14, severity 3, 8 findings; + T608C W3, W8, W9, W13; plus T609, T597 (merged); plus T559 (merged, T1599) |

Release: this release
Affects: repo only

Source: data pipeline review 2026-11-09 (owner-led; 14 areas + a gap check, every finding re-read against the code and release data by a second reviewer). Rank 14 of 17; highest severity 3 of 5.

Line numbers are the reviewers' and may be off by a few. Fixes are proposals: re-read the code before building. Also
covers T608C W3, W8, W9, W13 (the T608 part C audit, git history: T608C-findings.md).

Done: 1 failed read never written back empty (afbdaf2d2 W3, 026ca775b W13 etag); 2 daily jobs watched (e777f33e8); 3
email channel (069d61d45); 4 worker half (306056ce9); 5 status before notify + cron logs (924221934, W8); 6 no date
window (cb1ac2397); W9 purge failures (dd7032d6c).

## Work (left)
2. **Outside heartbeat** (Severity 3) (a second worker; no GitHub schedule): an outside check (the site or data worker, or an uptime
   ping on /status.json `updated`) that alerts when no feed has run within its cadence, so the whole worker stopping is
   noticed.
4. **App outbox half.** Built: cbe329ae9 (only our worker's 400/413 + `error` is final; send() answers the real outcome).
   Built (cloud, PR for 1.0.1): a queued report refused while flushing in the background, that no send() waits on, is
   kept with the worker's words (`outbox.refused()`, its own store, until `dismiss(id)`); flush takes out the report it
   POSTed by id (a send() during the POST, with the queue full, dropped the wrong one); the cap never drops a report in
   flight or one a send() waits on, and every drop is reported; a store whose read fails is not written over. The
   form's What happened box stops at REPORT_LIMITS.text (4000; the payload already cut the rest on Send, unseen).
   LEFT (later, owner): a screen that shows `refused()` to the reader (UI: options as pictures to the owner first).
   Owner 2026-12-17: "Yes add limit other wise leave the report for later." Was:
   (Severity 3, reaches an angler.) app/packages/data/src/report/outbox.ts:66-73: any status other than 2xx, 5xx, 408, 429 is
   'refused'. flush() (outbox.ts:96-104) removes a refused report from the queue and returns only the sent count; its
   one background caller discards even that (update/service.ts:457 `void o.outbox.flush().catch(() => {})`). No
   reportFailure. send() with a non-empty queue (outbox.ts:80-84) then answers `{kind:'sent'}` because the id is no
   longer queued, even when it was refused. Fix: treat only 400/413 with a JSON `error` body from our worker as
   permanent; keep everything else queued; on a permanent refusal call reportFailure and keep the text for the reader;
   send() returns the real outcome.
7. **Review app Reports tab** (with T609's W18 and W10). BUILT (PR #1136, 2026-12-22), waits for the Mac test: the tab reads production's reports and staging's, each from its own worker with its own token file
   (`pipeline.reports.WORKERS`: `.run-token.prod`, `.run-token`); one that fails says why in its own group and never
   hides the other; `truncated` / `skipped` are said on screen; it looks back 180 days, as long as reports are kept (was
   90); a list that is not whole no longer drops kept reports; a read-only Crashes sub-tab (GET /crashes, the defects).
   Layout question to the owner (pictures in the thread, 2026-12-22): A two groups, live app first (recommended, built);
   B one list by date with a tag; C one list at a time with a switch. The words ("Live app", "This list is cut. ...")
   are proposals. Owner 2026-12-22, on the card "Pick how the Reports tab shows the live app and staging": "A: two groups,
   live app first".
   LEFT (owner): triage state in a file beside the marks. AGENTS 66 says the review app writes one thing, a mark, and
   "never add a write route", so the status stays in the browser until he changes that rule.
   Mac test 2026-12-22, FAILED: "Staging's Reports list never fills: the tool gives up after 30 seconds." Fixed in the same
   PR: the worker lists the store whole and reads six reports at once (it asked for each of the 180 days, twice), and no
   longer calls a list whole when a day fills it to exactly 500; the tool waits 180 s, so it also works on a worker not
   yet deployed. PR #1136 merged 2026-12-26. The worker half reaches staging and production with their next deploy.
   Second review of that list, 2026-12-26: a `since` that is no real day (2026-13-01) is refused by the worker and by
   `python -m pipeline reports` (it read as 0 reports); a stored report that holds nothing is counted as skipped.
8. **report/3 locator.** (Severity 2.) A report's `section` is a section handle of one tiles vintage (core/src/menu/report.ts:89,
   194-195, 242) plus water id, part and the MAP CENTRE rounded to 3 places (report.ts:111-115), not the tap point; the
   review app resolves the handle only for this build's handle digest (curation-review/backend/reports.py:86-88,
   132-137, 158-159). Example: a report made on tiles d5242c0c70509877.* shows vintage 'other' and no geometry once the
   review app serves a newer atlas. Fix: add a vintage-free locator to report/3: the tap's lon/lat (4 places) or the
   section's blue-line key and measure from the tiles; or keep old releases' handle tables so the review app can
   translate (release id is in the report).

## Acceptance
A failed or corrupt R2 read of status.json / notify state stops the write (test). An outside heartbeat (worker-started, no GitHub schedule) tells the owner when the worker or the backup stops. feeds.sh refuses a deploy with no email secret. A queued report the endpoint refuses is shown to the user as not sent.

Depends: —. Size: M. Owner: no.

## Merged in 2026-12-04 (T1412)

Owner 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T609 — Feeds worker: fixes from the outside-in audit (from T609-worker-audit-fixes.md)
- Status when merged: PARTIAL. Source: T608 part C audit (git history: T608C-findings.md; W1-W20). W3, W8, W9, W13 are T558's; W2, W6 are T559's. Depends T558, T559 (same files; one agent does all three in order).
- Built: W7 f19e26a3b, W1 592144f2e, W4 7f0273448, W5 dbef7f480 (the ranked-share check not added), W15 ccd044950, W14 ed4872785, W12 9423258fa, W10 worker side d9a13521e, W11 a09928919, W19 by cap c09d3c180.
- LEFT: (1) W17: size caps and no blind redirects on upstream reads, ECCC values range-checked. (2) W20: crash kinds never told are not re-read every run. (3) W16 (worker + review app): a second read-only token for GET /reports and /crashes (the review app no longer holds the token that runs jobs and sends mail), a production twin of `deploy/staging/rotate-run-token.sh`, scripts pass the token with `curl -H @file`. (4) Review app (`curation-review/`; list the change for it, do not edit it here): (W18 and W10 below: BUILT with T558 item 7) W18 the Reports tab reads staging by default (`backend/reports.py` DEFAULT_URL), needs a staging/production switch (or both listed), each with its own token file (`.run-token`, `.run-token.prod`), add it to T404's switch list (overlaps T558 item 7); W10 the tab shows "list cut at 500" / "N unreadable" when GET /reports and /crashes answer `truncated` / `skipped` (d9a13521e). Anything not done is listed in the report with its W number.
- Acceptance: each W item has a test or is closed with a reason; worker tests green; nothing deployed without the owner's usual staging deploy. Size M-L.

### T597 — Two feeds worker run failures on 2026-11-09/10 are explained and guarded (from T597-worker-run-errors-nov-9-10.md)
- Status when merged: PARTIAL. Built items 1-3: 5c7b9719d (gauge crons skip 00:05 UTC; a late run meeting the turn is one degraded line, with T550 item 4), ecd2de06a (obs.json keeps last rows of stations not rewritten), 7834e740e (worker serves `inputs` on /status.json, status.ts INPUT_FORMATS; both sync-inputs scripts, one copy `deploy/lib/input-formats.sh`, refuse an input format the deployed worker does not list), prod twin 5325db02f (prod's first seed needs `FEEDS_WORKER_NOT_LIVE=1`). Staging worker with `inputs` deployed 2026-11-12 00:08 UTC. The gauges' 00:05 UTC whole-run 404 (428 stations) was confirmed on two nights and about 6 of 7 by the 7-day count; the 08MF0xx 404 did not reproduce. Overlaps T550, T558.
- LEFT (Claude): read a week of /status (the archive has the run log) for item 1: no whole-run gauge failure at the day turn. Acceptance: that, and uploading a newer-format input before its worker fails at upload with a plain message (built). Size S-M.

## Merged in 2026-12-15 (T1599): T559 — Privacy: backups and rate-limit records are deleted when the privacy page says they are
From tickets/T559-privacy-retention-matches-the-page.md (full text in the archive after the next archive pass).
1. Privacy: backups and rate-limit records deleted when the privacy page says (W2 backups cfcdf7e07, W6 counters fb5f387a3, built). Left (Claude): re-read and record both buckets' lifecycle rules (staging and production; needs a Cloudflare login, set outside the repo).
2. The live prune is proven by unit tests only (`pruned` was 0 because the daily set was two days old): read `/status.json` again once a backup is past its window. Acceptance: a purged report or crash record is gone from daily / monthly backups within the stated period; rate-limit objects expire; the lifecycle rules are read and recorded. Size S.
