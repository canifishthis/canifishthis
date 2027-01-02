# Runbook: Claude Code cloud sessions (T1614)

What every cloud chat follows. How the machine is set up, and the owner's words behind each rule:
`docs/runbooks/cloud-environment.md` (only when you need it). The environment is the owner's, named CanIFishThis.

## Never in a cloud session

heavy.sh jobs, emulators and the simulator, data builds, `release`, the staging upload, anything with
`CONFIRM_PROD`, the LLM parser, secrets. No key of this project goes to the cloud. Batches that need a phone wait for
the Mac.

## What works, and what does not

- Gate: `.venv/bin/python scripts/before_push.py --no-tier` and `pnpm -C app check`, once the clone has full history
  (`git fetch --unshallow --filter=blob:none`), plus the tests of what you touched. Project threads do not run the
  repo's start hook.
- The no-data tier (`bash scripts/pytest-chunked.sh -- -q`) takes about 22 min and fails tests whose tools the VM
  lacks (`tippecanoe`, `rsync`) and 3 `test_makefile` app_dev tests: CI is the authority.
- `make check` and every verb through `scripts/heavy.sh` stop at once: it is macOS-only.
- GitHub: REST (`gh api`) works; GraphQL is refused, so `gh pr …`, `before_pr.sh` and the merge-queue polls do not.

## The web app on real data

The dev loop reads staging, not `data/` (63 GB, on the Mac only):

    EXPO_PUBLIC_DATA_BASE=https://data-staging.canifishthis.ca APP_DEV_TILES_CMD='sleep infinity' bash scripts/app-dev.sh

then http://localhost:39218. `APP_DEV_TILES_CMD` replaces the local tile server (it must keep running: `true` stops the
web server with it). Shots for a pick (AGENTS 34d): headless Chrome is at `$CHROME_PATH`. A picture goes to the owner
in the chat, never into git.

## Pull requests

1. Ticket numbers: the cloud proxy refuses `ledger.mjs --claim-ref` (it lets only branches through). Work on a branch
   named for the work (e.g. `audit/r1`), name no new ticket id, and leave the claim to the Mac chat, which claims the
   number and adds the ticket file on the branch before it arms the PR.
2. Branch, commit and push as on the Mac (AGENTS W47, W48); open the PR with REST:
   `gh api repos/canifishthis/canifishthis/pulls -f title=… -f head=<branch> -f base=main -f body=…`.
3. Queue your own PR only when no Mac test is needed before it merges (level "Release pass" or "None" below), `ci ok`
   is green on its last commit and any second review it needs (W69) is done (owner, 2026-12-21: "Yes cloud can
   queue if no Mac needed"). By REST:
   `gh api -X PUT repos/canifishthis/canifishthis/pulls/<n>/ccr/auto_merge -f merge_method=merge`; if it is refused,
   say so in the PR and leave it to the owner. A "Before merge" PR waits: the owner taps "Merge when ready" in the
   GitHub app, or the Mac chat runs `before_pr.sh --enqueue`. Read the checks with
   `gh api repos/canifishthis/canifishthis/commits/<sha>/check-runs`.

## Cloud rules (owner, 2026-12-17: "All as proposed")

1. **Test on the Mac.** Every cloud PR body ends with a "Test on the Mac" section at one of three levels, and its
   lines go into [T1600's cloud page](../../tickets/T1600-files/cloud-mac-checks.md). Also say what did not run: the full app
   vitest run often stops at the cloud's time limit.
   - **Before merge:** the change can alter what anglers are told through the data (bindings, the reach walk,
     `POLICY_VERSION`, `data/curated/`), what the map draws (a tile rebuild), or the data writers, release, upload or
     CI scripts. The Mac runs the binding diff, the tile build or the data and slow tiers, then arms. CI runs none
     of these.
   - **Release pass:** only a phone shows it (timing, gestures, device storage, screen readers). Not blocking.
   - **None:** docs, logic covered by tests that ran, or a web change shot on staging. Say "none" and why.
2. **What it affects.** Every ticket (its `Affects:` line) and every PR say where the change shows: web app, mobile
   app, both apps, data, or repo only. This goes by where you see it, not by folder: ui-native code reaches both apps.
3. **UI work.** Any change you can see loads the ui-change skill, even one the owner dictated: 2 to 4 whole options
   built in the web app on staging data, shot from the real screen, and checked against past picks in the tickets and
   docs/OWNER-RULINGS.md. A UI thread runs on the CanIFishThis
   environment. A thread that cannot reach staging stops and says so: it does not ship without pictures.
4. **Data builds.** The cloud reads staging data and data builds only, and never changes them. A bug found there goes
   to the owner in the thread with its evidence, and becomes a ticket only after his yes. Regs audits only report.
5. **One ticket, one thread.** Before starting, read the open PRs and `claude/*` branches for the ticket.

## Hand-off to the Mac

A cloud orchestrator keeps its restart page on the `notes` branch (`ledger.mjs --note <chat>`) like a local one. Back on
the Mac: read the page, enqueue the open PRs, and pull a session still running with `claude --teleport <session>`.
