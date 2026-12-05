# T1414 — Tests that still fail after T1399 and the new clone, before the 0.12.0 release
Status: OPEN — left (Claude): fix or re-pin each test below; none of them is the taps fix (T1333 item 7).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1414 | Tests that still fail after T1399 and the new clone, before the 0.12.0 release | OPEN | — | fix each failing test below |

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

## Acceptance
Each test passes on the 0.12.0 candidate, or its expectation changes with a reason (the data changes the owner has
read, T1333 ## Owner).
