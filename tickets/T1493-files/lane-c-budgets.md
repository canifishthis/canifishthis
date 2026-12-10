# T1493 lane C, C2: budgets that never need raising (check-size.mjs)

## What changed

- Repo-wide totals (`readingLines` 11,761, `treeLines` 26,537, `treeFiles` 1,700) no longer gate: `totals()` prints one
  trend line on every run and to `$GITHUB_STEP_SUMMARY`. These three carried the +N comment chains (the churn).
- Exception maps gone: TICKET_OVER, PAGE_LONG (+PAGE_ROOM), MARKDOWN_LONG. T1029 (396), T1041 (321), T1072 (165) were
  split once into `Tnnn-files/` pages (61 / 43 / 98 lines left); the text moved verbatim.
- LOGS (a path list, no numbers): RULINGS, OWNER-RULINGS, GOTCHAS, decisions, three release runbooks, two repo-move pages,
  ROADMAP-after-0.9.0, the T1108 handoff. Each is held per entry (a heading's block, 80 lines) and by the 700-line file cap.
  Two entries were over: release-gates-explained stage 1 (113) and ROADMAP prompts (144); their bold check/prompt names
  became `####` / `###` headings (14 and 11), so each is its own entry.
- LOOKUP files have no line cap (CHANGELOG, the parser prompt, API.md, the book's reference words, and
  multi-part-waters.md, a one-off program record of 763 lines). Was: caps of 1200 / 777 / 840 held by hand.

## Numbers that never need raising (each is per unit; growth splits, never raises)

| number | unit | what a hit means |
|---|---|---|
| 80 / 30 / 450 / 60 / 60 | README / START-HERE / AGENTS / STATUS / restart page | cut; a new AGENTS rule replaces an old one (owner 12-09) |
| 150 | an open ticket | its history goes to `Tnnn-files/` pages |
| 150 | a page outside tickets and logs | cut or split by subject |
| 80 | one log entry | add sub-headings |
| 700 | one markdown file (not look-up) | split the log by subject |
| 40 | a package README | still the one list left (below) |
| 140,908,411 | picture bytes | the only total that gates (git keeps pictures forever) |

## Not done, said plainly

- README_LONG (7 READMEs held at 56-122 lines, each shrink-only) is still a map: cutting those READMEs is a content
  decision (app/tools/README.md lists 58 tools). Proposal: the owner says whether an index README may be 130 lines.
- No archive-by-program tool for logs: a log at 700 lines is split by subject by a person. CHANGELOG's window (newest 2
  minors) is T1490 / step 6 in `release --cut`, not here.
- AGENTS.md stays at 450; the window of STATUS and the changelog entry cap (40 lines) belong to the release tool.
