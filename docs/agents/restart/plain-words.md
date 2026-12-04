# Restart: the plain words chat (T1343, T1408), and the next chat's job

The UI sweep (T1401) is merged (#577); its owner looks went into #577's PR notes and T1366 is closed (owner
2026-12-04: "these look good i think").

## T1343 plain words
- Worktree `~/dev/personal/wt-esl`, branch `feat/T1343-plain-words`. Its PR: `gh pr list --head feat/T1343-plain-words`.
- Every owner answer is built: the word answers and the strike list ("no strikes") in the ticket's `## Owner`, the 30
  rule lines, the app's voice ("I" for the developer's acts, "the app" for the screen, no "we") and the three asked
  again after the review in rule-answers.md (T1343's files folder, on the branch).
- Owner 2026-12-04 approved the review's three new lines and the longer lines ("these look good i think"); record it
  in the ticket's `## Owner` if the PR does not carry it yet.
- Left, small (own tickets if they matter): `Shell.tsx` / `NetBanner.tsx` comments quoting old banner words;
  `tools/seo/gauges.ts` "Waters this gauge serves" against the app's "Waters that use this gauge"; `bait.ts`
  `moveAllowances` still reads the WHY word for "is still OK"; the two live-release story cases in
  `decidedStory.fixture.test.ts` were skipped (no release in the worktree). The pipeline's ". Either one is enough"
  reaches phones with the next data release.
- Follow-ups filed: T1406 (every Classified Water part drawn), T1407 (cross-region kokanee totals).

## T1408 more map room on Conditions
- Worktree `~/dev/personal/wt-cond-space`, branch `feat/T1408-map-room` (the ticket itself is #581). A `ui` lane
  measured and cut the empty foot space; if the floating line needs a visible change it brings options with pictures
  under `.playwright-mcp/t1408/` for the owner to pick. Check its commits before a PR.

## Next chat: tidy and triage the tickets (owner 2026-12-04)
"we should have less then 400 tickets so we want to merge combine close tickets that are stale etc etc to get to a
reasonable amount the recatalogue and triage". Start from the 2026-12-03 buckets
(triage.tsv in Claude's memory folder for this repo, under night-notes-2026-12-03-ticket-triage; T1373 #539 closed 91 of them) and the tickets filed since (T1403-T1408):
1. Close what is done or stale, merge duplicates into one ticket, archive closed ones (`ledger.mjs --archive`).
2. Then a fresh catalogue: what to build next, in what order, for the owner to pick.
