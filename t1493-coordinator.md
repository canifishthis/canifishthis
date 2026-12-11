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
- Merged since: #785 (ticket archive, 150 → 73 lines; old parts in T1493-files/asks.md) #786 (step 8: About shows
  Build/Test version/Code/Came with data on dev+staging; prod unchanged; owner "C extra rows on test builds") #787
  (lane N small finds: preview link, regen hooks, load admit HEAVY_MAX_LOAD_PER_CORE=2.0 guessed, r2-lifecycle.sh).
- Staging R2 rule pr-shots-14d (pr-shots/, 14 days) APPLIED 12-10. Repo-level CF/R2 keys deleted; still owed: a
  staging deploy works on the next rc tag.
- #788 (lane O) MERGED 23:17: jobs per PR head 35 → 31 (docs 7 → 4: commits/actionlint+zizmor/gitleaks now steps of
  ci-fast, still fail docs ok; mutation 2 → 1, PR only for AGENTS 33). Kept: CodeQL c-cpp (memorytrim.cpp, default
  setup), ci-ok jobs, changes/ok chain, shards. Trade-off: actionlint/zizmor no longer on push to main. Still 31 > 20:
  next lever: fewer, longer shards (each pays ~50 s setup); no GitHub Team (owner).

- Lane P: #789 MERGED 12-11 (PR builds; second review's 8 fixes in; `sed -i` Linux fix).
- Lane Q done 12-11 (owner "we want them to touch down too"): #781 #726 MERGED; #724 #728 CLOSED (already on main:
  d339ed5dd; 38cf16728 + ef6083d78); #792 MERGED 12-11. #723 (4 test-bed files) left the queue on a flake (vitest slow 1/2: Chrome launch 30 s timeout,
  water-map-steps-layout) and was re-queued and MERGED 12-11 03:17Z. Lane Q fully landed.
  Local branch wip/T1483-sweep-scenarios holds an unpushed test-bed commit (c9931cd88) from #726's branch: ask/ticket.
- Step 2 note 12-11: since #788 only docs PRs merged (1.5-1.8 min); #789's run sat behind lane Q's burst of pushes.

## Owner answers 12-10
- #770 lands despite local red-then-green 16.7 %/12.5 % (CI 0.15 %): "Land now".
- Step 8 rest: "What to test" from commits on INTERNAL tracks only (Play notes back to changelog bullets before a
  promote to Closed). Private R2 rc copies: "later make sure to ticket it" → T1521 POSTPONED (#790 merged).
- GitHub paid plans: "i dont want github paid" (12-10). Step 2's lever is fewer, longer shards only.
- 7 Google API keys in public history (Jan 2026 parser scripts): "Already revoked"; allowlisted in .gitleaks.toml.

## Next
1. Step 8 rest: lane-h Next 2 (What to test, internal only) was ALREADY DONE in #784 (lane L: rc notes on internal
   only; play-upload/testflight-distribute refuse them on promote/external; Closed gets the prod build anyway).
   Next 3: lane R (Sonnet, ../wt-t1493-r, branch ci/T1493-fixed-in) builds pipeline/feedback_fixed_in.py + a make rc
   step (`fixedin`, last) + `make fixed-in TAG=v<x.y.z>`: PR #793, read by the coordinator, ENQUEUED 12-11 (no second
   review). First CI run red on a real guard (test_workflow_pins: test_rc.py named the docs-only feedback-log path);
   fixed e1e2f97c5 (tests use ff.LOG), RE-ENQUEUED. Dry run on v0.12.0-rc.1: 10 rows -> `0.12.0 (pending, in rc.1)`; T1426/T1427 `#n` rows stay by hand.
   After it merges: Step 8 is done (bar T1521, later); tell the ticket.
   #789 PR builds: first real run untried. Next 4 is T1521 (later).
2. Step 2 proof (old chat handed this over 12-10): re-measure over code PRs merged AFTER #788 (gate_report's
   method; scratch script was step2.py: merged head's pull_request runs, first created → last done). n=9 before #788:
   median 7.8 min; un-queued 5.5. If still > 6.4: fewer, longer shards (no GitHub Team: owner 12-10).
3. Step 6 proof waits for the 0.12.1 staging release (owner told 12-10; a 0.12.0 data release only for the proof
   would cost hours: release/0.12.0 is 222 commits behind main).
4. Owner 12-11 changed the order (#794, plan.md + ticket): step 13 (data build, T1410) and 0.12.1 UI run side by side
   in TWO OTHER CHATS (prompts given; their pages: notes t1493-step13.md, release-0.12.1-ui.md; step 13 notes in
   T1493-files/lane-s13.md). UI: all proposals picked first, one sweep; then one internal rc on the sped-up data build
   tests both. This chat keeps only CI/CD: #793, #794, step 2 proof, and the T1493 ticket (still its only writer).

## Worktrees
wt-t1493-r (#793), wt-t1493-order (#794):
remove each after its PR merges and `git status` is clean.
