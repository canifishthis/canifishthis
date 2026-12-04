# Restart: the UI sweep chat (T1399)

Ticket: `tickets/T1399-ui-sweep-one-app-look.md` (the ticket table, owner answers in `## Owner`).
Load the `ui-change` skill first (`.claude/skills/ui-change/SKILL.md`); every UI sub-agent runs as type `ui` (or its
brief says "load the ui-change skill first"), Sonnet for UI work.

## Where things are
- Worktree `~/dev/personal/wt-ui-sweep`, branch `feat/ui-sweep`, from `origin/main` (owner 12-04: "a new release so we
  can work off main etc etc normal release pathway"). It carries T1398's three commits (the skill, the `ui` agent,
  T1395-T1397) until T1398 has its own PR; rebase onto main once that merges.
- `.venv`, the generated tiles and the release folder are links to the old checkout (read only; never commit them).
- Web: `bash scripts/app-dev.sh` in the worktree, then http://localhost:39218. Owner 12-04: "ideally use the webapp
  to do all the changes and only the emulater at the end". Dev never serves `/assets/fonts/` (Metro owns `/assets`),
  so a test browser routes those requests to `app/tools/seo/fonts/<Face>.woff2`; without it every picture is drawn in
  a fallback face. Feed folders under `data/generated/` are links too. A water page is `/?regs=<id>&view=<view>`
  (Stave Lake `wbk:329291805`).

## The job
T1399's table and `## Owner` lines: picks with pictures first, then one PR on T1395's parts; proof per the skill;
`before_pr.sh --title`, a second-agent review, auto-merge; close every covered ticket.

## State (2026-12-04, ~11:00)
- Owner picks: all asked and answered (T1399 `## Owner`, batches 1-4c plus T1348 A). Nothing waits on the owner.
- Merged into `feat/ui-sweep`: lanes gate, parts, core, cond, keys, adopt, tiles (G), units (H), chrome (I), suite (J),
  factsmap (K, veil checked in pictures), search (M), marks (L: Font Awesome solid icons, brown "may be private"),
  bugs (Q: T1369 key flash after Spots, T1121 gauge page leftovers; both tested).
- Lane N (one label per lake/park/sea) was merged and REVERTED: its 190 px padding hid the names entirely. T1394 and
  T1396 stay open with the cause; the fix needs label points in the tiles.
- Running: lane O (`wt-ui-sweep-marks`, branch `feat/ui-sweep-colours`): T1348 A colours and the "Map:" label. Lane P
  (`wt-ui-sweep-labels`, branch `feat/ui-sweep-fixes`): the fix list below.
- Next: merge O and P, pictures (T1348 on the map), the full proof matrix, emulator last, `before_pr.sh`, a second
  review, the PR; close or update the covered tickets.

## Fix list (lane P)
- Conditions foot: the Key chip wraps under the picker at 390. The Change map: "1.4× today" overlaps the scale bar.
- Text under 12 px (Rules month letters, day names). The depth key ignores the feet setting. No key row for private
  land. The inline `›` in core link strings. The Layers sheet reads the lake file.

## Open for the owner (say in the PR, not blocking)
- Temperature "warm" stays coral (#E86C48), which is near the "rules" reds. T1348 A named Flow/Level, Change, Runs.
