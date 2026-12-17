# T1414 — Tests that still fail after T1399 and the new clone, before the 0.12.0 release
Status: OPEN — the data tier's 4 fixed (#596); left (Claude): the 0.12.0 cut's step 5 shows the app re-pins listed below
(stretch-names, twoRegions), then they land with its re-cut; test_source_registry and test_steelhead_waters (the pins PR).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1414 | Tests that still fail after T1399 and the new clone, before the 0.12.0 release | OPEN | — | the cut's step 5 re-pins (below); the pins PR: bathymetry_pdfs, steelhead_waters |

Release: this release
Affects: repo only

## Why
On 12-04, a re-cut rehearsal ran on 7e7afeb30: all 6 steps passed and 2 golden pages change (page-oracle.json,
edge_unnamed.json). A run of the data tier on the full build found the tests below failing. They are not
caused by the taps change. Each one needs a look before the 0.12.0 cut.

## On the re-cut fixtures (the app)
- `app/tools/stretch-names.test.ts` (T517): the Fraser's lowest part (Mission to Spuzzum) reads [true,false], not
  [true,true]; the Fort Nelson eco-reserve end reads km 158.1, not 158.
- `app/tools/seo/site.test.ts` (T195/T672 W4): no lettered-region water is in several regions now, likely the West
  Road after T1399.
- `app/conformance/src/regs/twoRegions.fixture.test.ts` (T190), 2 tests: gnis:26104 has 0 parts from region_line:5 to
  region_line:7A; T1399 moved the mouth part's ends.

## The pipeline data tier (`--with-data`, on the full build)
- test_part_runs::test_the_run_checks_catch_a_broken_run (5): gnis:39325 part 4 from confluence:gnis:14225 is "no cut
  or end the file can name".
- test_region_homes::test_only_straddlers_carry_two_regions_standing_tables: the Fraser piece 356364114:418405 is gone.
- test_dfo_salmon::test_unmarked_continuation_rows_are_right_aligned.
- test_review_closed_areas: an ERROR in the hand-placed stretch end test.
- DONE (feat/T1414-pin-pdfs-steelhead): test_source_registry (`bathymetry_pdfs` absent) and test_steelhead_waters (the
  list not built). The PDFs and the steelhead records are copied from the old checkout and PINNED (owner 2026-12-04:
  "we want to get these (bathymetry_pdfs and steelhead_waters.json) and pin them"; the list is ours, so its input is
  pinned, T1383). The list rebuilt on the 0.12 build: +10 waters, -2 (Maria, Gravel Sloughs), 4 counts; owner
  2026-12-04 "A. Accept the new list" (data/curated, fingerprint a0be34d04b8cf07b).

## At the 0.12.0 cut: what the release's step 5 must show (not in #596)
The fixtures are re-cut by the release on its candidate (docs/runbooks/release.md step 5, `--accept-fixtures`), never in a
lane: a lane's re-cut turns every local gate red against LATEST until the cut. Measured on r-b2770f72b495 (a rehearsal
re-cut, regs fixture r-5d1acc14ecd8); each a change the owner read (T1399 answer A and its side atlas, the full build's
binding diff, T1333 ## Owner 2026-12-04; the West Road's words: ## Owner below).
- Golden pages: page-oracle.json loses x27p2 (the West Road's 7A-only part, gone); edge_unnamed.json one handle
  932768 -> 932924.
- stretch-names: the Fraser from Mary Ann Creek up to Spuzzum Creek is in Regions 2 and 3 (14.7 km along the line), so
  the Hope bridge part ends at "Mary Ann Creek confluence" (was "Spuzzum Creek confluence"): `n[above]` ends
  " → Mary Ann Creek confluence"; `spanName` "Landstrom Bar sign zone boundary (km 156.5) → Mary Ann Creek
  confluence". The Fort Nelson eco reserve's upper end reads "(km 158.1)" (was "(km 158)"; 158.03 -> 158.10, its
  outline the same within 3 mm). CHECK at the cut: ~70 m, outside the binding diff's <= 25 m class; confirm it is in
  the diff the owner read before re-pinning.
- twoRegions: the West Road is in Regions 5 and 7A from its mouth, so its straddler part's ends are
  `["mouth", "length:356364550:52689"]` ("Mouth -> Side channel below Euchiniko River"; was region_line:5 ->
  region_line:7A); the ladder expectations hold on it unchanged.
- site.test (T672 W4): #596 already checks every water with a focus and pins the West Road by id ([5, 6, 7]); it
  passes on LATEST and on the re-cut (the West Road's focus turns "5", its share picture "Region 5", was "Region 7A").

## Done in #596 (the data tier, on the full build r-b2770f72b495)
- test_part_runs (5): the Fraser's new `confluence:` ends name waters the reduced file lacked; the named waters come
  along and only the Fraser's problems are read.
- test_region_homes: the Fraser 3 / 5 straddler starts at 356364114:418394 (re-cut 11 m lower).
- test_dfo_salmon right-aligned rows: the 2025-03 Region 5a page was only in the old checkout's churn cache; frozen as
  a fixture beside the Region 6 ones.
- test_review_closed_areas: passes once `data/source/fwa/fwa.gpkg` is there (missing: a 503, the `closure` KeyError).
  One run had a SIGSEGV in the `wt` fixture's `git init` (an ERROR); the next eight passed, no change made.

## Acceptance
Each test passes on the 0.12.0 candidate, or its expectation changes with a reason (the data changes the owner has
read, T1333 ## Owner).

## Owner
- [ ] 2026-12-04 — the West Road's new words (share picture "Region 5", was "Region 7A"; the part "Mouth -> Side
  channel below Euchiniko River", was "Region 5 boundary -> Region 7A boundary"): ship as is, show first, or ticket
  them? → "B. Show me first" (2026-12-04): screenshots to him; #596 waits until he has seen them.
- [x] 2026-12-04 — shown the West Road before/after (share picture, list of parts) → "so the cuts seem better not
  having the tiny sliver for one but something is nice about the labels also saying if a cut is a region boundary
  (even if in brackets next to other label? i know blackwater is in multiple regions. and straddles a bunch... )".
  The cuts stand; the region-boundary note on part labels goes to T1191 (the naming model).
