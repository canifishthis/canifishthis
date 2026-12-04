# Restart: the UI sweep chat (T1401)

Ticket: `tickets/T1401-ui-sweep-one-app-look.md` (the ticket table, owner answers in `## Owner`). It was T1399 until
2026-12-04: main took T1399 first, so older commit subjects on the branch say T1399 (main's T1399 is about area lines).
Load the `ui-change` skill first (`.claude/skills/ui-change/SKILL.md`); UI sub-agents run as type `ui` (or their brief
says "load the ui-change skill first"), Sonnet.

## Where things are
- Worktree `~/dev/personal/wt-ui-sweep`, branch `feat/ui-sweep` (pushed to origin), from main, with main merged in on
  2026-12-04. It carries T1398's commits (the skill, the `ui` agent); T1398 has no PR of its own and ships in this one.
- `.venv`, the generated tiles and the release folder are links to the old checkout (read only; never commit them).
  The release-folder link breaks check-tickets ("beyond a symbolic link"): move it to the scratchpad for any ticket
  check, `check:fast`, push or `before_pr.sh`, and put it back after.
- Web: `bash scripts/app-dev.sh` in the worktree, then http://localhost:39218. Route `/assets/fonts/` to
  `app/tools/seo/fonts/<Face>.woff2` in a test browser. A water page is `/?regs=<id>&view=<view>`.

## State (2026-12-04, evening): all built, all lanes merged, nothing waits on the owner
- Every owner pick is built (T1401 `## Owner`, batches 1-4c, T1348 A, the scale bar card).
- Also built: T1369, T1121, T1400 (a live light/dark switch half restyled the map), T1061 (bar floor kept the last
  water's height), T1404 (phone map never said "look drawn": the Facts tab lit while Conditions stayed), Depth foot
  clear, runs banner on Runs only, 12 px scale text. The 5 s opening OSM credit line stays (OSMF attribution).
- Proof done: web 320/360/390/900/1280 light/dark/cvd (`.playwright-mcp/sweep/proof/`); emulator text 1/1.15/1.3,
  T1400, T1369, T1061, T1404 10/10 (`.playwright-mcp/sweep/emu/`); release gate PASS twice; scenarios two-days,
  water-nav, back-flash, mode-switch, tab-content, flows-into-band, depth-foot PASS; a11y-walk clean where it reached
  (Offline/Help/Sources not reached: a Notifications sheet covered More in its headless run).
- Gates on HEAD: typecheck, `pnpm ui` (804, none new), knip, `check:fast` (link aside). The pre-push hook passed all
  13 steps on the last push; the lane T merge is not pushed yet.

## Next
Done 2026-12-04: before_pr PASS (fourth run; the first three hit load timeouts), the second review fixed
(`fffb79383`, `50d186787`), the tickets closed (T1366 IN REVIEW for the owner's look), PR #577 with auto-merge.
1. Watch #577 into main; after it merges, remove `~/dev/personal/wt-t1403` once #575 is in too.
2. T1343 (plain words) is stacked on this branch in `~/dev/personal/wt-esl` (`feat/T1343-plain-words`, lanes C, R, S
   merged); its PR opens after #577 merges.

## For the PR notes (owner looks, not blocking)
- Light "low flow" f2 is #B98443, not #A86F35 (too near the Indigenous brown); Change status floors in
  `tools/change-colours.test.ts` were lowered; dark `color.survey.sheet` is a new olive #7A8F5A; Change fills a
  modelled lake (Harrison) solid brown; light run.off #B49AD2 not yet seen on a map with run data (dev data stale).
- Temperature "warm" stays coral (#E86C48), near the rules reds.
- "Private land" key row is new.
- Regs link lines (`core/regs/words.ts`, about 25 "... ›") keep their typed chevron: golden link runs, own ticket.
- Runs chips: Coho gold and Sockeye orange (orange should mean rules only); Runs histogram bars are blue.
- Dark: faint fish pictures in the Runs chips; "None recorded" / "Run, not now" dim in the dark Runs key.
- cvd: the "Normal" tan flow line is weak against beige land.
- Phone at text 1.3: the search result's "Open" arrow sits low; the More tab's Settings row needs a scroll.
