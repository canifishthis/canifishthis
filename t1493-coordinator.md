# T1493 coordinator — restart page (2026-12-10 night)

Read AGENTS.md, tickets/T1493-faster-dev-loop.md, tickets/T1493-files/plan.md § 4, guards.md, and each spec-*.md.
The coordinator is T1493's only writer of the ticket; lanes write tickets/T1493-files/lane-<x>.md.

## Standing rules (owner)
- Lanes are sub-agents in their own worktrees. Opus where an angler can see it, Sonnet otherwise. Pass `model`.
- Heavy jobs only via heavy.sh. Never the LLM parser, never prod (A7).
- Since step 3 (#770): push normally (the hook is ~5-9 s), open the PR, `scripts/before_pr.sh --enqueue` (~1 s).
  CI_OUTAGE="<reason>" brings back the old local gate. A PR whose branch lacks the new script: check CLEAN/title,
  then `gh pr merge N --merge --auto --match-head-commit <sha>`.
- W69 second review only when sensitive (gates, release/deploy, angler data) or large; small CI tweaks need none
  (owner 12-10: "not every pr needs a second review"). Report each merge to the owner in short plain lines.
- The merge queue: watch with the graphql mergeQueue entries query; autoMergeRequest is null while queued.

## Merged 12-10
#769 #770 (step 3) #771 (vitest times, tippecanoe retry loop) #772 (step 9) #773 (step 7) #774 (step 8 part 1)
#775 #776 (step 10) #777 #778 (slow-tier fixes) #779 (slow layout test) #780 (T1520 slivers) #783 (enqueue
 waits for a fresh push) #782 (sidecar re-fold) #784 (env secrets; 07028e8a7 fixed set -u + a google-auth skip). Tag ruleset id 29227235 (v* create/update/delete, admin bypass).
`feeds` Environment created (main only); `staging` takes v*-rc.* tags only.

## In flight
- Env secrets DONE: feeds-hydat green under `environment: feeds` (run 48655243490); the 4 repo-level CF/R2 keys are
  deleted (only MAPBOX_PUBLIC_TOKEN left at repo level). Still owed: a staging deploy works on the next rc tag.
- Step 8 Settings proposal, lane M (ui agent, wt-t1493-m, branch ui/T1493-settings-build-info): first round A-D was
  in Settings; owner 12-10: "why not in about instead?" → lane M rebuilds it in About's Versions table (A fold into
  rows + Code row, B A + Copy/Share, C extras on dev/staging only). Owner 12-10 picked "C extra rows on test builds"
  (production keeps today's table). Lane M: drop the look switch, Android shot, PR + enqueue, no second review.

## Owner answers 12-10
- #770 lands despite local red-then-green 16.7 %/12.5 % (CI 0.15 %): "Land now".
- 7 Google API keys in public history (Jan 2026 parser scripts): "Already revoked"; allowlisted in .gitleaks.toml.

## Next
1. Step 8 rest: Settings shows version/rc/commit/data r-id — a 34d proposal (2-4 options built, shot, ui-change
   skill; drafts in lane-h.md). PR builds take the counter; ASC highest as the iOS floor.
2. Step 2 proof: median PR CI wall over ~10 code PRs after #771 vs baseline 10.7 min. 12-10 interim (gate_report's
   method): n=5 (#776 #778 #779 #780 #783) median 7.0 min, p90 13.0; target ≤ 6.4.
3. Step 6 proof: a release run that passes follows (slow tier green except no_slivers until #780's data and
   sidecars_agree's 13 braid rows until the next atlas build), then upload + `make rollback-data GO=1`.
4. Then T1410 (data build speed), then 0.12.1.
5. Ticket T1493 is at its 150-line limit: archive closed items before the next edit.

## Worktrees
wt-lanek-main (#782 merged), wt-t1493-l (#784 merged), wt-t1493-m (lane M):
remove each after its PR merges and `git status` is clean.
