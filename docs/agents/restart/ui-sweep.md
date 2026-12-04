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

## State (2026-12-04, ~03:00)
- Owner picks so far are in T1399 `## Owner` (batches 1-3). Still to ask (batch 4): the Facts map header (T1362: his ideas,
  name over the map, expand icon, shaped maps, 2 columns on web, fade the surroundings), square marks + "may be private"
  (T1372 item 4, T1364 p2), T1394 tidal labels (before/after), T1348 per-view colours, the "release" colour conflict
  (game fish `restricted` vs salmon `salmon.release`, found by the core lane).
- Merged into `feat/ui-sweep`: lanes gate, parts, core (no visible change), cond (5 flat colours, arrows, 4-segment picker,
  T1304 fix), keys (one Key card on every map tab, plain credits, Layers on Facts, no +/- on phone).
- Lane `adopt` (worktree `wt-ui-sweep-adopt`) was running: Icon 2 px, chevrons, badges, borders, Facts rename, chips,
  scrubber. Merge it next; then build: the tile redesign (picked A, InfoTiles.tsx + T1368 words), depth units in More
  (T1397), Layers rows (T1302 A), then the batch 4 picks.
- Pictures: Playwright saves under the old checkout's `.playwright-mcp/sweep/` (its allowed root); sheets are made with a
  small PIL script (scratchpad, gone after a reboot: rewrite if needed).

## Fix list (found in pictures, not yet built)
- Conditions at 390: the Key chip drops to a second line under the 4 segments; make the line fit or accept the wrap.
- Conditions key: drop the "Tap a day" row (a black square swatch with no meaning); keep the hint under the tiles once.
- Facts tile "5,641 ha" wraps (fixed by the tile redesign); Rules month letters and day names under 12 px (check all).

## Known before the PR
- check-tickets: markdown outside tickets is over its budget (T1398's files); cut lines, never raise the budget.

