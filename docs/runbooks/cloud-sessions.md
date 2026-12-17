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

    EXPO_PUBLIC_DATA_BASE=https://data-staging.canifishthis.ca APP_DEV_TILES_CMD='sleep infinity' bash scripts/app-dev.sh

then http://localhost:39218. `APP_DEV_TILES_CMD` replaces the local tile server (it must keep running: `true` stops the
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
3. Do not enqueue: the owner taps "Merge when ready" in the GitHub app, or the Mac chat runs `before_pr.sh --enqueue`
   and watches the queue. Read the checks with `gh api repos/canifishthis/canifishthis/commits/<sha>/check-runs`.

## Hand-off to the Mac

A cloud orchestrator keeps its restart page on the `notes` branch (`ledger.mjs --note <chat>`) like a local one. Back on
the Mac: read the page, enqueue the open PRs, and pull a session still running with `claude --teleport <session>`.
