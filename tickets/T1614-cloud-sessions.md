# T1614 — Claude Code cloud sessions can work on this repo

Status: OPEN — the hook and the runbook are in this PR; left: a fresh cloud session proves the hook and the
setup script (owner starts it), then B1 of T1606 runs as a cloud lane.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1614 | Claude Code cloud sessions can work on this repo | OPEN | — | a fresh cloud session proves the hook (owner starts it) |

Release: this release
Affects: repo only

Source: owner, 2026-12-16: "also i will have bad service for the next few days. i am wondering if there is a way to do
development for this as a project in claude? so we can use claude cloud to do a lot of the work and iterating? maybe
there is a way to do ui stuff etc...? thoughts make a new prompt to explore this."

## Owner
- [x] 2026-12-16 — which way (A Remote Control / B cloud only / C Mac + cloud lanes / D pause) → "cloud then sometimes ill hotspot my mac" (2026-12-16)
- [x] 2026-12-16 — "ideallly it should use real data off r2 too": the web app reads staging's R2 bucket (public, no keys)
- [x] 2026-12-16 — made the claude.ai environment "CanIFishThis" (Limited network + data-staging.canifishthis.ca)
- [x] 2026-12-17 — five cloud rules (Test on the Mac levels, Affects line, UI by the ui-change skill, data builds
  read only, one ticket per thread) → "All as proposed"; "make sure to fix all tickets to have what it effects item
  etc"; "It should be part of ticket format needed by ci" (2026-12-17). Built: docs/runbooks/cloud-sessions.md
  "Cloud rules", the `Affects:` check in `check-tickets.mjs`, an Affects line on every open ticket.
- [ ] 2026-12-16 — add the repo to the environment's Repositories list, so new sessions clone it
- [x] 2026-12-17 — ticket versions → "I think we need to change the way that versioning works on tickets so that you can
  just say next release or future work, etc. And then the ticket that you pull into the next release will determine the
  version rather than labeling the version for tickets." (2026-12-17); with Affects → "that ticketing change could go
  alongside what this ticket touches. Mobile app, web app, data, both, etc." (2026-12-17); the next release → "We only
  want the current version being worked on and the version after that defined in the roadmap. Everything beyond that is
  future work." (2026-12-17). Built: the `Release:` and `Affects:` lines, check-tickets refuses an open ticket without them.

## Work
1. `scripts/cloud-session.sh` as a SessionStart hook (`.claude/settings.json`): a no-op unless `CLAUDE_CODE_REMOTE=true`;
   unshallows the clone (the check-tickets tests read history), sets `.githooks`, installs what the setup script missed.
2. `docs/runbooks/cloud-sessions.md`: what runs, the web app on staging data, what never runs there, PRs by REST,
   hand-off. The hook prints the rules and points at it at every cloud start (AGENTS.md is at its 450-line budget).
3. A fresh cloud session starts with no manual step, and `before_push.py --no-tier` and `pnpm -C app check` pass there.

## Acceptance
Item 3 seen in a fresh session; the local start is unchanged (the hook exits at once on the Mac).
Size: S. Owner: starts the proving session.

## Proof, cloud lane B1 (2026-12-17)
Two sessions of lane B1 ran. The first, on the Default environment, started in a shallow clone with no `app/node_modules`, no `.venv` and no `core.hooksPath`: the SessionStart hook had not run. `bash scripts/cloud-session.sh` by hand fixed it (about a minute).
The second, started on CanIFishThis, needed no manual step: full history, `.venv`, `app/node_modules` and `core.hooksPath=.githooks` were there at the first command. In it `scripts/before_push.py --no-tier` passed (about 5 min) and `pnpm -C app check` ran about 25 min: 11,575 tests passed; the only 5 failures were `RegsScreen.test.tsx` timings that expect the old 300 ms hold (T1461), fixed in the same PR (that file re-run: 709 passed). Proxy refused only `redirector.gvt1.com` (Chrome component update), harmless.
