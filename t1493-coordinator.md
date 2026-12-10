# T1493 coordinator — restart page (2026-12-10 afternoon, wave 3 started)

Read AGENTS.md, tickets/T1493-faster-dev-loop.md (Progress, Finds), tickets/T1493-files/plan.md § 4 (step numbers
everywhere are plan § 4's: owner 12-10 "yes plan § 4 steps 7-10"), parallel.md, guards.md, baseline.md.
The coordinator is T1493's only writer; lanes write tickets/T1493-files/lane-<x>.md.

## Standing rules (owner)
- Lanes are sub-agents in their own worktrees (`scripts/worktree-setup.sh`). Opus where an angler can see it, Sonnet
  otherwise; reviews on Sonnet. Pass `model` every time.
- Heavy jobs only through heavy.sh. Never the LLM parser, never prod (A7). Staging R2 / site / feeds worker ok.
- W69 second review for CI/guards/release changes. G18 spec first; proof is a number against baseline.md.
- Owner 12-10: "make our ci/cd fast robust concise and not a limitng factor for our dev".

## In flight (check gh pr list + each lane-<x>.md before acting)
- Lane E (main checkout, release/0.12.0): #769 merged into release/0.12.0; `release --staging` running, then
  `make rollback-data GO=1` + smoke + upload again. Release day: no heavy jobs elsewhere until it ends.
- Lane F step 3 (wt-ci-authority, ci/T1493-ci-authority): spec-ci-authority.md. Opens PR, NOT enqueued. Then W69
  review, then ASK the owner before landing: local red-then-green 16.7 % full / 12.5 % hook (>5 %), CI 0.15 %.
- Lane G step 7 (wt-t1493-g), lane H step 8 part 1 (wt-t1493-h, Opus; Settings display needs a 34d UI proposal
  later), lane I step 9 (wt-t1493-i). Each opens a PR, not enqueued; each needs W69 review. Step 10 after 7 + 9.
- #771 (wt-step2-proof): vitest times, apt/curl retry, T1493 progress. W69 review running. Not enqueued (release day;
  before_pr.sh runs suites until step 3 lands).
- Lanes push --no-verify during release day (said in the PR body).

## Next
1. Step 2's proof: PR CI wall median over the next ~10 code PRs vs 10.7 min (#765: 6.4 min).
2. After the release ends: enqueue the reviewed PRs (before_pr.sh --enqueue, or the new path once step 3 lands).
3. Step 10 (supply chain), then T1410 (data build speed), then 0.12.1.

## Worktrees
wt-t1519 + wt-rel0120 (lane E; remove after it reports, clean), wt-ci-authority, wt-step2-proof, wt-t1493-g/h/i.
