# Restart: the UI sweep chat (T1399)

Ticket: `tickets/T1399-ui-sweep-one-app-look.md` (the ticket table, owner answers in `## Owner`).
Load the `ui-change` skill first (`.claude/skills/ui-change/SKILL.md`); every UI sub-agent runs as type `ui` (or its
brief says "load the ui-change skill first"), Sonnet for UI work.

## Where things are
- Worktree `~/dev/personal/wt-ui-sweep`, branch `feat/ui-sweep`, from `origin/main` (owner 12-04: "a new release so we
  can work off main etc etc normal release pathway"). It carries T1398's three commits (the skill, the `ui` agent,
  T1395-T1397) until T1398 has its own PR; rebase onto main once that merges.
- `.venv` and `data/generated/tiles`, `data/release` are links to the old checkout (read only; never commit them).
- Web: `bash scripts/app-dev.sh` in the worktree, then http://localhost:39218. Owner 12-04: "ideally use the webapp
  to do all the changes and only the emulater at the end". Dev never serves `/assets/fonts/` (Metro owns `/assets`),
  so a test browser routes those requests to `app/tools/seo/fonts/<Face>.woff2`; without it every picture is drawn in
  a fallback face. Feed folders under `data/generated/` are links too. A water page is `/?regs=<id>&view=<view>`
  (Stave Lake `wbk:329291805`).

## The job (owner 12-04)
1. Know every UI ticket: one table in T1399 (ticket, change, shared part, owner pick, overlaps).
2. Audit what is built twice; name the shared part, token or core function.
3. Proposals with pictures (Today vs options A-D), one dialog question each; change nothing anglers see before picks.
   Shared parts that look the same as today may be built meanwhile.
4. One PR: T1395 parts and `pnpm ui` first, screens onto them, then the picked looks. Proof matrix per the skill;
   `before_pr.sh --title`, a second-agent review, auto-merge; close every covered ticket.

## Known before the PR
- check-tickets: markdown outside tickets is over its budget (T1398's files); cut lines, never raise the budget.

## Step
Step 1 and 2 running (read-only agents).
