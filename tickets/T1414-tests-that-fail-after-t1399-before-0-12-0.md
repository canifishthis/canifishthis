# T1414 — Tests that still fail after T1399 and the new clone, before the 0.12.0 release
Status: OPEN — fixed or re-pinned on the candidate r-b2770f72b495 (fix/T1414-tests-after-t1399): the 3 app files and 4 of
the data tier's; left (Claude): test_source_registry and test_steelhead_waters (the pins PR, feat/T1414-pin-pdfs-steelhead).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1414 | Tests that still fail after T1399 and the new clone, before the 0.12.0 release | OPEN | — | the pins PR: bathymetry_pdfs, steelhead_waters |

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
- test_source_registry::test_every_source_file_is_where_its_dataset_says: `bathymetry_pdfs` is not on disk in the new
  clone.
- test_steelhead_waters: `data/generated/steelhead/steelhead_waters.json` is not built in the new clone.

## Done (2026-12-04, on r-b2770f72b495; the fixtures re-cut on it, `sync.mjs`: regs fixture r-5d1acc14ecd8)
Each a change the owner read: T1399 answer A and its side atlas (Fraser into Region 3, the West Road on the 7A / 5
line), and the full build's binding diff he accepted (T1333 ## Owner, 2026-12-04).
- stretch-names: the Fraser from Mary Ann Creek up to Spuzzum Creek is in Regions 2 and 3 now (14.7 km along the
  line), so the Hope bridge part ends at the Mary Ann Creek confluence; Fort Nelson eco reserve upper end km 158.03 ->
  158.10 with the reserve outline unchanged (3 mm): the closure cut since T1392 / T1399.
- twoRegions: the West Road is in Regions 5 and 7A from its mouth; its straddler part is "Mouth -> Side channel below
  Euchiniko River" (was "Region 5 boundary -> Region 7A boundary"); the region-line ends are gone from it.
- site.test (T672 W4): the West Road's focus is "5" now (first of its mouth part's regions), so no lettered-focus water
  is in several regions; the check runs on every water with a focus, the West Road pinned by id ([5, 6, 7]).
  Seen: its share picture says "Region 5" (was "Region 7A").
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
