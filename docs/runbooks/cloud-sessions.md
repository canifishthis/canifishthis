# Runbook: Claude Code cloud sessions (T1614)

Owner, 2026-12-16: "i am wondering if there is a way to do development for this as a project in claude? so we can use
claude cloud to do a lot of the work and iterating?" He picked "cloud then sometimes ill hotspot my mac".

A cloud session is a Claude Code session on an Anthropic VM (Ubuntu 24.04, about 4 CPUs, 16 GB RAM, 30 GB disk) with a
clone of this repo, started from claude.ai/code or the phone app's Code tab. It draws on the owner's plan like a local
chat. Docs: https://code.claude.com/docs/en/claude-code-on-the-web and .../cloud-environments.

## The environment (claude.ai/code, the owner's; named CanIFishThis)

A Project's threads start on the project's environment (Default unless set in Project settings), not on the one last
picked; give the project the environment below, or Default the same settings. Project threads do not run the
repo's `.claude/settings.json` hooks: the setup script does their unshallow and hooks path.

- Network: Limited, package managers allowed, plus `data-staging.canifishthis.ca` (staging's R2 bucket, read-only).
- Setup script: in `canifishthis/`, pin pnpm 9.12.0, `pnpm install --frozen-lockfile` in `app/`, a `.venv` from `requirements.txt` with
  `-c constraints.txt`, then `git fetch --unshallow --filter=blob:none` and `core.hooksPath .githooks` (each `|| true`).
  No environment variables and no network secrets: no key of this project goes to the cloud.
- `.claude/settings.json` runs `scripts/cloud-session.sh` at every start (a no-op on the Mac): full git history,
  `.githooks`, and the installs again if the setup script's cache missed them.

## What runs there (measured in the first smoke session, 2026-12-16)

| step | result |
|---|---|
| `.venv/bin/python scripts/before_push.py --no-tier`, `pnpm -C app check` | pass once the clone has full history (the hook does it) |
| no-data tier, `bash scripts/pytest-chunked.sh -- -q` | about 22 min, peak about 2 GB; 23 tests fail on tools the VM lacks (`tippecanoe`, `rsync`) and 3 `test_makefile` app_dev tests ("left running"): CI is the authority |
| web app on staging data | the map draws tiles and regulation lines from staging (below) |
| GitHub | REST (`gh api`) works; GraphQL is refused (403), so `gh pr …`, `before_pr.sh` and the merge-queue polls do not |

`make check` and every `make` verb that goes through `scripts/heavy.sh` stop at once: heavy.sh is macOS-only.

## The web app on real data

The dev loop reads staging, not `data/` (63 GB, on the Mac only):

    EXPO_PUBLIC_APP_VERSION=$(node -p 'require("./app/apps/mobile/app.json").expo.version') \
    EXPO_PUBLIC_DATA_BASE=https://data-staging.canifishthis.ca APP_DEV_TILES_CMD='sleep infinity' bash scripts/app-dev.sh

then http://localhost:39218. Without the version the page says "New data needs a new page" and draws no map. `APP_DEV_TILES_CMD` replaces the local tile server (it must keep running: `true` stops the
web server with it). Shots for a pick (AGENTS 34d): headless Chrome is at `$CHROME_PATH`. A picture goes to the owner
in the chat, never into git.

## Never in a cloud session

heavy.sh jobs, emulators and the simulator, data builds, `release`, the staging upload, anything with
`CONFIRM_PROD`, the LLM parser, secrets. Batches that need a phone (1.0.1 B5-B8) wait for the Mac.

## Pull requests

1. Ticket numbers: the cloud proxy refuses `ledger.mjs --claim-ref` (it lets only branches through; seen 2026-12-16).
   Work on a branch named for the work (e.g. `audit/r1`), name no new ticket id, and leave the claim to the Mac chat,
   which claims the number and adds the ticket file on the branch before it arms the PR.
2. Branch, commit and push as on the Mac (AGENTS W47, W48); open the PR with REST:
   `gh api repos/canifishthis/canifishthis/pulls -f title=… -f head=<branch> -f base=main -f body=…`.
3. Queue your own PR only when no Mac test is needed before it merges (level "Release pass" or "None", rule 1 below),
   `ci ok` is green on its last commit and any second review it needs (W69) is done. Owner, 2026-12-21, verbatim: "Yes
   cloud can queue if no Mac needed". By REST: `gh api -X PUT repos/canifishthis/canifishthis/pulls/<n>/ccr/auto_merge
   -f merge_method=merge` (not tried yet, 2026-12-21; if it is refused, say so in the PR and leave it to the owner). A
   "Before merge" PR waits: the owner taps "Merge when ready" in the GitHub app, or the Mac chat runs `before_pr.sh
   --enqueue`. Read the checks with `gh api repos/canifishthis/canifishthis/commits/<sha>/check-runs`.

## Cloud rules (owner, 2026-12-17)

Owner's worry, verbatim: "I am a little nervous about this cloud work. Since we don't have the same checks and agent
requirements etc etc I'm worried it would cause regression." And: "Not every pr needs Mac tests but some definitely do
and we need to define when clearly." He picked "All as proposed" for the five rules below, and added: "make sure to fix
all tickets to have what it effects item etc" and "It should be part of ticket format needed by ci". Each rule comes
from a cloud PR of 2026-12-16/17.

1. **Test on the Mac.** Every cloud PR body ends with a "Test on the Mac" section at one of three levels, and its
   lines go into [T1600's cloud page](../../tickets/T1600-files/cloud-mac-checks.md):
   - **Before merge:** the change can alter what anglers are told through the data (bindings, the reach walk,
     `POLICY_VERSION`, `data/curated/`), what the map draws (a tile rebuild), or the data writers, release, upload or
     CI scripts. The Mac runs the binding diff, the tile build or the data and slow tiers, then arms. CI runs none
     of these. (#1087 binding diff not read; #1063 tiles not rebuilt; #1084 data writers and a fixture re-cut.)
   - **Release pass:** only a phone shows it (timing, gestures, device storage, screen readers). Not blocking.
     (#1064 the 1.5 s hold; #1083 the report store on a device; #1061 `part=` on a phone.)
   - **None:** docs, logic covered by tests that ran, or a web change shot on staging. Say "none" and why.
   Also say what did not run: the full app vitest run often stops at the cloud's time limit (#1061, #1063, #1082, #1087).
2. **What it affects.** Every ticket and every PR say where the change shows: web app, mobile app, both apps, data,
   or repo only. This goes by where you see it, not by folder: ui-native code reaches both apps. Owner, 2026-12-17:
   "that ticketing change could go alongside what this ticket touches. Mobile app, web app, data, both, etc." The
   ticket's `Affects:` line (web app, mobile app, both apps, data, repo only) and its `check-tickets.mjs` check land
   with the `Release:` line in PR #1088 (T1614).
3. **UI work.** Any change you can see loads the ui-change skill, even one the owner dictated (new beyond AGENTS 34d):
   2 to 4 whole options built in the web app (on staging data in the cloud), shot from the real screen, and checked against past picks in the tickets and
   docs/OWNER-RULINGS.md. A UI thread runs on the CanIFishThis environment. A thread that cannot reach staging stops and
   says so: it does not ship without pictures (#1082 went out with none).
4. **Data builds.** The cloud reads staging data and data builds only, and never changes them. A bug found there goes
   to the owner in the thread with its evidence, and becomes a ticket only after his yes. Regs audits only report.
5. **One ticket, one thread.** Before starting, read the open PRs and `claude/*` branches for the ticket: T1609/T1612
   and T1306 were each coded twice (branches `0ldjw8` and `gpg6bh`, never merged).

## Hand-off to the Mac

A cloud orchestrator keeps its restart page on the `notes` branch (`ledger.mjs --note <chat>`) like a local one. Back on
the Mac: read the page, enqueue the open PRs, and pull a session still running with `claude --teleport <session>`.
