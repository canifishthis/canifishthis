# T1493 coordinator — restart page (2026-12-10, after wave 2)

Read AGENTS.md, tickets/T1493-faster-dev-loop.md (Progress, Finds), tickets/T1493-files/plan.md § 4, parallel.md,
guards.md, baseline.md. The coordinator is T1493's only writer; lanes write tickets/T1493-files/lane-<x>.md.

## Standing rules (owner)
- Lanes are sub-agents in their own worktrees (`scripts/worktree-setup.sh`). Opus where an angler can see it
  (release data), Sonnet otherwise; reviews on Sonnet, normal effort. Pass `model` every time.
- Heavy jobs only through heavy.sh. Never the LLM parser, never prod (A7). Staging R2 / site / feeds worker are ok.
- Each PR: open it, then `scripts/before_pr.sh --enqueue`. W69 second review for steps 2, 3, 6, 7, 9, 10.
- G18 spec first; proof is a number against baseline.md. Report to the owner in short plain lines as each PR merges.

## Done
- Wave 1 + wave 2 merged (see T1493 Progress), plus today: #753 vitest slow tier re-cut, #764 claim-ref push fix,
  #765 T1518 Canada.ca site banner (feeds worker deployed to staging; prod deploy is the owner's), #766 #767 lane B
  close (cdp.open 30 s launch deadline), #768 T1519 test now names the view's status (not reproduced on main).
- Lanes B, C, D closed. Lane A's finds are in lane-a.md.

## In flight
- Lane E (Opus), started by the previous chat: owner picked "cherry-pick" (12-10): #751 #760 #762 onto
  release/0.12.0, `release --staging` in one go, then `make rollback-data GO=1` + smoke + upload again. Its result
  lands in lane-e.md. Check `git log origin/release/0.12.0` and lane-e.md before acting; do not start a second run.

## Next, in order
1. **Step 3 now** (owner 12-10: "step 3 is improtant we really want fast prs asap so we can start developement
   again"). Plan § 4 step 3: `before_pr.sh --enqueue` pushes and enqueues by auto-merge; CI and the merge queue
   decide; no local suites; the pre-push hook keeps commitlint, ledger, format, secrets (<30 s); the old full local
   run behind one flag for a CI outage. The plan said "lands only when step 1's rate holds" (red-then-green <5 % over
   a week; 12.5 % / 11.9 % after one day): put that to the owner as a question before landing, with the numbers.
   Spec first (spec-ci-authority.md), W69 review. Proof: push-hook time, enqueue time (gate-log.jsonl, 1000-1900 s
   today), median PR lead time.
2. Step 2's proof, owed since #753 merged: PR CI wall median vs baseline.md 10.7 min (target −40 %; wave 1 9.1 min).
   Refresh slow-tier times: `node tools/vitest-shards.mjs --write-times` from the timings-app-* artifacts.
3. Docs PR to T1493 Finds: tippecanoe apt flake in pipeline-ci (add a retry; #764 shard 4); red-then-green 12.5 %
   full gate / 11.9 % pre-push (one day); lane A's finds; #753's stale artifact-name comment.
4. Wave 3: step 7 (short release summaries), step 8 (docs budgets: owner picks), steps 9 + 10 (`make` front door +
   SHIPPING.md; PR batching rule: owner picks). Then T1410 (data build speed), then 0.12.1.

## Worktrees left
- wt-t1519 (lane E), wt-rel0120 (release). Remove only after lane E reports and `git status` is clean.
