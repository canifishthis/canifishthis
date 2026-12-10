# T1493 coordinator — restart page (2026-12-10 evening, wave 3 coded)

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
#775 #776 (step 10) #777 #778 (slow-tier fixes). Tag ruleset id 29227235 (v* create/update/delete, admin bypass).
`feeds` Environment created (main only); `staging` takes v*-rc.* tags only.

## In flight
- #779 slow layout test to the slow tier (+ sequencer test reads slow files from git); #780 T1520 sliver pieces
  (reviewed, for 0.12.1 data); #782 sidecar takes the build's fold/name reports + braid offset (reviewed);
  #783 enqueue waits 20 s for a fresh push. All armed.
- Lane L (ci/T1493-env-secrets, wt-t1493-l): owner answers 12-10 — CI keys "Two Environments"; worker secrets
  pushed from `staging` on each deploy ("Yes, staging first", REPORT_SALT keeps its value); tester notes
  "Internal only, plain words". ORDER: owner runs `gh secret set ... --env feeds|staging` (list given to him) →
  lane L's PR merges → dispatch one feeds-hydat run → delete repo-level copies (keep MAPBOX_PUBLIC_TOKEN).
  Auto mode refused reading local key files: values come from the owner.

## Owner answers 12-10
- #770 lands despite local red-then-green 16.7 %/12.5 % (CI 0.15 %): "Land now".
- 7 Google API keys in public history (Jan 2026 parser scripts): "Already revoked"; allowlisted in .gitleaks.toml.

## Next
1. Step 8 rest: Settings shows version/rc/commit/data r-id — a 34d proposal (2-4 options built, shot, ui-change
   skill; drafts in lane-h.md). PR builds take the counter; ASC highest as the iOS floor.
2. Step 2 proof: median PR CI wall over ~10 code PRs after #771 vs baseline 10.7 min.
3. Step 6 proof: a release run that passes follows (slow tier green except no_slivers until #780's data and
   sidecars_agree's 13 braid rows until the next atlas build), then upload + `make rollback-data GO=1`.
4. Then T1410 (data build speed), then 0.12.1.
5. Ticket T1493 is at its 150-line limit: archive closed items before the next edit.

## Worktrees
wt-step2-proof, wt-slowmove, wt-enq-race, wt-t1493-j, wt-lanek-main, wt-t1493-l, wt-t1519, wt-rel0120:
remove each after its PR merges and `git status` is clean.
