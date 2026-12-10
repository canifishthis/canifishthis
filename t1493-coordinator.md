# T1493 coordinator — restart page (2026-12-10 late, handover to a new chat)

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
 waits for a fresh push). Tag ruleset id 29227235 (v* create/update/delete, admin bypass).
`feeds` Environment created (main only); `staging` takes v*-rc.* tags only.

## In flight
- #782 (sidecar fold/name reports + braid offset, reviewed): title was 107 chars → shortened; fresh docs run;
  auto-merge armed at fb876003f.
- #784 lane L (ci/T1493-env-secrets, wt-t1493-l, head da8b5c302): feeds workflows under `environment: feeds`;
  staging deploy pushes REPORT_SALT/NOTIFY_EMAIL_TO via push-worker-secrets.sh (skips with a warning when both are
  unset; the worker keeps its own values); rc notes internal only, refused on any closed/external send. W69 review
  done (no blockers; 6 findings fixed). Auto-merge armed.
- Env secrets DONE 12-10: the 4 repo-level CI keys copied into the Environments by a temporary sealed-box workflow
  (deleted with its run and branch): feeds = CF account + R2 x2; staging = CF token + CF account + R2 x2 +
  STAGING_RUN_TOKEN. REPORT_SALT / NOTIFY_EMAIL_TO are not in GitHub (only in the worker); optional.
- AFTER #784 MERGES: `gh workflow run feeds-hydat.yml --ref main -f upload=false -f force=true`; if green,
  `gh secret delete` CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY at repo
  level (keep MAPBOX_PUBLIC_TOKEN); then confirm a staging deploy still works on the next rc tag.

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
wt-step2-proof, wt-slowmove (#779 merged), wt-enq-race (#783 merged), wt-t1493-j, wt-lanek-main, wt-t1493-l, wt-t1519, wt-rel0120:
remove each after its PR merges and `git status` is clean.
