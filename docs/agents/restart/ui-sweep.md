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

## State (2026-12-04, ~12:30)
- Owner picks: all asked and answered (T1399 `## Owner`, batches 1-4c plus T1348 A). Nothing waits on the owner.
- Merged into `feat/ui-sweep`: lanes gate, parts, core, cond, keys, adopt, tiles (G), units (H), chrome (I), suite (J),
  factsmap (K), search (M), marks (L), bugs (Q: T1369, T1121), colours (O: T1348 A, no "Map:" line today), fixes (P:
  foot line fits at 360+, 12 px floor, depth key units, "Private land" key row, no typed `›`, Layers sheet no lake file).
- Lane N (one label per lake/park/sea) was merged and REVERTED (190 px padding hid the names). T1394 and T1396 stay
  open: the fix needs label points in the tiles.
- Pictures after O and P: `.playwright-mcp/sweep/after/o-*.png`, `p-foot-sheet.png` (one line at 360/390, wraps at 320).
  The Runs map draws nothing in dev: the local run-timing data is out of date (banner), not a code fault.
- Merged since: lane R (T1400 live theme switch; scale bar card, owner "A: small white card").
- Gates on the merged branch: typecheck, `pnpm ui` (804, none new), knip, style, every `check:fast` step; vitest 1000
  files pass. check-tickets fails only while the `data/release` link is in place (move it aside: 54/54).
- a11y-walk: clean wherever it reached; Offline/Help/Sources not reached (an auto-opened Notifications sheet covered the
  More tab in its headless run). Proof pictures: `.playwright-mcp/sweep/proof/` (sheets `sheet-*.png`).
- Running: lane S (`wt-ui-sweep-proof`, branch `feat/ui-sweep-proof`): Depth's blank band, the runs banner on Depth,
  credits box open on load, scale text 11 -> 12 px.
- Next: merge S, re-picture those, emulator pass (text 1.15/1.3, T1061, T1400 on the phone), close/update tickets,
  `before_pr.sh` (link aside), a second review, the PR.

## For the PR notes (owner looks, not blocking)
- T1348 lane O: light f2 is #B98443, not the sheet's #A86F35 (ΔE 10.9 to the Indigenous brown failed the build); the
  Change status floors in `tools/change-colours.test.ts` were lowered (browns/blues near amber/blue status, which the
  Change view never draws); `color.survey.sheet` in dark is a new olive #7A8F5A; Change fills a modelled lake (Harrison)
  in solid brown; light run.off #B49AD2 needs a look on a map with run data.
- "Private land" key row (lane P) is new.
- Regs link lines (`core/regs/words.ts`, about 25 "... ›") keep their typed chevron: golden link runs, own ticket.

## Open for the owner (say in the PR, not blocking)
- Temperature "warm" stays coral (#E86C48), which is near the "rules" reds. T1348 A named Flow/Level, Change, Runs.
- Runs chips: Coho gold and Sockeye orange swatches (orange should mean rules only); the Runs histogram bars are blue.
- Dark: faint fish pictures in the Runs chips; "None recorded" / "Run, not now" dim in the dark Runs key.
- cvd: the "Normal" tan flow line is weak against beige land (cvd flow tokens unchanged by T1348).
