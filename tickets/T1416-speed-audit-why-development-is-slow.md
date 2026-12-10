# T1416 — Speed audit: where a pull request's time goes, and what to change
Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1416 | Speed audit: where a pull request's time goes, and what to change | DROPPED | 24634e09f 32b3cac1a 07e2f0504 | folded into T1493 (T1493-files/folded.md) |

Source: owner 2026-12-04: "what makes everythign take so slow could I have another agent look at speeding stuff up
development speed is at a crawl currently...". Measure and propose only; nothing is changed by this ticket.

Read `T1416-files/audit.md` first: the numbers, each with its source, the ranking and the fixes F1-F7.

## What it found, in short
- A code PR takes 37-52 min from its last commit to merged (592: 42, 594: 37, 597: 52); a docs PR takes 3.
  Today's merged PRs: median open-to-merge about 28 min for code (`gh pr list`).
- The same two suites run four times per code PR: `before_pr` (9-17 min), the PR's CI (10-13), the merge queue's CI
  (11-13, the same workflows again), the main push's CI (after the merge). CI had 0 red in 23 PR runs: the local gate
  catches first, so each later run only confirms.
- `pipeline check` is one job of 12 min (Tests 623 s on a 4-vCPU runner); the app is 4 shards at 8-9 min.
- The machine is CPU-bound, not memory-bound: load 12-13 on 18 cores; the same app suite took 252-309 s alone and 560-627 s
  beside two other gates.
- About 9 `before_pr` runs a day fail, each on a real repo guard, found at minute 5-10 of the run.
- Not measured: heavy.sh queue waits and pauses (no history is kept); lane transcripts.

## Options (the owner picks one)
| | what | saves per code PR | risk |
|---|---|---|---|
| A | pre-push skips what before_pr proved; guards first in before_pr; shard `pipeline check`; histories | 10-14 min | none |
| B (recommended) | A + open the PR first, run before_pr beside CI, enqueue only on PASS (one AGENTS line) | 20-24 min | none |
| C | B + the merge queue runs only the guards when main has not moved since the PR's CI | 30-35 min | low |
| D | C + CI as the only whole-suite run | +1-5 min over C | CI goes red more; not recommended |
T1410 (the data build, 91-108 min per full build) is separate and per release; T1409's tier speedup is done.

## Owner
- [x] 2026-12-04 — Pick option A, B, C or D from `T1416-files/audit.md`. A needs nothing from you; B changes one AGENTS line
  (before_pr runs beside the PR's CI, enqueue only on PASS); C changes what the merge queue re-runs. → "C. B + lighter
  merge queue" (2026-12-04): build A + B + C; the AGENTS W47 line for B and C is his word.

## Acceptance
Each picked fix is its own ticket; after it, the same PR path is timed again from `gh pr view` and the result written in Done.
No guard is loosened (W46): a fix only moves, shares or shards a check.

## Done: what the three PRs measured (2026-12-05)
These are the CI PRs themselves, not ordinary code PRs. Times from `gh pr view`, gate-history.tsv and the run pages.

| PR | PR open to merged | last push started to merged |
|---|---|---|
| #608 (A, old path) | 20 min | not measured |
| #613 (B) | 16 min | about 23 min |
| #616 (C) | 16 min | about 29 min |

- Before: 37-52 min from the last commit. The goal of under 20 is not met by these.
- Still the long parts: the pre-push hook 6.5-12 min (before the PR can open); `before_pr` 10-11 min on B and C
  (7.5 on A; not looked into); the slowest app vitest CI shard about 10 min; the merge queue 5-6 min.
- Light queue seen working on #616: pipeline tests, app vitest and bundles skipped; about 5 min, the guards' own time
  (app `gates` 3.3 min).
- Left open from C's review, optional: the green-mark lookup does not check which workflow uploaded the artifact.


## Ordinary code PRs timed after A + B + C (2026-12-05)
Owner 2026-12-05: "time the ordinary code PRs merged since 2026-12-05 08:40 UTC (not CI-only or docs-only ones)".
Sources: `gh pr view` and `gh run list` / `gh run view` (UTC); `gate-history.tsv` and `heavy-history.tsv` (local PDT,
UTC-7, converted; each row is the end time); each lane's `date -u` before and after its pushes (hook time). before_pr
runs beside the PR's CI (B); the merge queue runs only the guards when main has not moved since the PR's CI (C).
"Guards only" means the quick checks; "full re-run" means all the app tests again. Left out: #623 (`docs(T1046)`, a
release-date record that also touches `changelog.ts`) and the docs-only and CI-only PRs.

| PR | last push started to merged | PR open to merged | pre-push hook | before_pr | PR CI (longest job) | merge queue |
|---|---|---|---|---|---|---|
| #622 (T1417) | 34.0 min | 69 min | 13.9 min | 9.0 min (app 391 s, tier 511 s) | 9.2 min (app) | 10.5 min: full re-run |
| #625 (T1419) | 18.3 min | 90 min | 3.0 min | 8.2 min (app 333 s, tier 413 s) | 7.9 min (app) | 4.4 min: guards only |
| #626 (T1424) | 17.1 min | 4 h 1 min | 2.4 min | 7.0 min (app 279 s, tier 344 s) | 10.7 min (app) | 3.6 min: guards only |
| #615 (T1382, another chat) | not recoverable | 3 h 45 min | not recoverable | not recoverable | 16.2 min (mutation) | 9.8 min: full re-run |

- Two of the three night PRs met the 20 min goal (17.1 and 18.3 min). The hook was short (2.4-3 min) and the queue
  ran guards only. #622 missed it: the hook took 13.9 min while device runs were going, and main moved during its CI
  (#624 merged 11:21:39, its CI started 11:18:13), so the merge group re-ran all the app tests: the app job took
  10.3 min of the queue's 10.5. That re-run is C working as designed.
- With a short hook, the PR's CI is the slowest step: the app job took 7.9-10.7 min. before_pr finished first on #626.
- PR open to merged is mostly the review round and the device proof on phones, not CI.
- Rejected pushes (the hook failed, a fix, a new push), not counted above; times from the lanes' `date -u` logs:
  #622 three (693 + 1,280 + 868 s, 47 min: a type error, a Depth picker test that failed while the Mac was busy,
  the layer-boundaries `node:fs` rule), plus a 1 s push of a commit refused for its header length; #625 two
  (685 + 1,218 s, 32 min); #626 two (223 + 154 s) and one refused in 3 s because auto-merge was armed.
- #626 lost one round: its 15:19 push conflicted with #625 (merged 13:06), so its PR CI did not run, yet
  `before_pr.sh --enqueue` printed "enqueued" (auto-merge armed only). Merging main and re-running cost 12.6 min from
  that push to the next, and the first before_pr run (414 s) was wasted.
- Not recoverable: #615's push times and hook (another chat; no `date -u`) and its before_pr (no row in either
  history file); #625's pushes between its review and its last push (not all logged); the exact moment of each
  enqueue (taken as before_pr's end). #615's last push was between its head commit (10:49:56) and its PR CI start
  (11:27:11), so its last push to merged was between 20.6 and 57.9 min.
- Over 20 min on #622 (34 min), so the options are under T1432 (items 8-11), for the owner to pick after 0.12.
