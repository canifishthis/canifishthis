# T1409 — Faster rehearsal and tests: run the test chunks and suites side by side, skip a repeat fresh copy
Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1409 | Faster rehearsal and tests: run the test chunks and suites side by side, skip a repeat fresh copy | DROPPED | 4e09f5671 | folded into T1493 (T1493-files/folded.md) |

Source: owner 2026-12-04, while the T1333 rehearsal ran: "so slow we will never finish", "look for easy ways to speed up
the build and rehearsal stuff", "the atlas build and stuff was super slow before too". Answer: "File both, do easy now"
(this ticket; the deeper deliver and atlas work is T1410).

What the 2026-12-04 logs show (a read-only look, the T1333 chat's scratch logs; minutes are measured, savings guessed):
- `release --staging --dry-run`: the fresh-copy pytest pass takes about 12 min; `--rehearse-follows` then runs the
  pipeline tests (4 min), app vitest (7 min), the worker tests and the pipeline data tier (the same 113 chunks again,
  about 12+ min) ONE AFTER ANOTHER.
- `scripts/pytest-chunked.sh` runs its 113 chunks one at a time; a chunk peaks at 0.1-1.3 GB on an 18-core Mac.

## Work
1. `scripts/pytest-chunked.sh`: run 2-3 chunks at once (a flag, default unchanged for CI), each still under
   `scripts/heavy.sh` and its pool; the 73 files that start a child process stay one per process. Guess: 8-10 min a pass.
2. `pipeline/release.py` (the follows stage, ~760 and ~790): start the pipeline, app vitest, worker and data-tier suites
   together, each its own heavy.sh job; report each one's result as now. Guess: 8-12 min.
3. `scripts/fresh-copy-tests.sh`: record the HEAD that last passed; skip the pass when HEAD and the tree are the same
   (fast-fail already skips by base commit). Saves the whole 12 min on a repeat rehearsal.
4. Keep a history of `python -m pipeline build --status` (each stage's time and memory) and the atlas step lines
   (`[curated splits: 471.7s]`), one line per run, so a slower step shows up (T1242's braid loops added ~7 min on
   2026-11-27 and nobody saw it). A file under `data/generated/`, not git.

## Acceptance
The same tests run and fail the same way (a planted failure in each suite still stops the rehearsal); a rehearsal
`--rehearse-follows` on an unchanged tree is measurably shorter (before/after wall time in Done). No build output changes.
Size: S-M. Owner: none (tests and tooling only).

## Done 2026-12-04 (4e09f5671)
1. `pytest-chunked.sh --jobs N`: a polling pool (macOS bash 3.2 has no `wait -n`); each chunk's output held and printed
   whole when it ends; a `test_curation_review*` chunk runs with nothing beside it. 3 small chunks: 8 s vs 14 s; a
   planted failure still exits 1 and is named.
2. `release.py` follows: the pipeline, app, worker and data-tier suites run in lanes side by side (each its own heavy.sh
   label), the app gates one lane in order; every failure still listed. `run_cmd` takes a `log`.
3. `fresh-copy-tests.sh` keeps the commits that passed whole (`~/.cache/bcfr-fresh-copy/passed`) and skips them
   (`FRESH_COPY_AGAIN=1` runs anyway). Data tier, fresh copy and before_pr run 3 chunks at once.
4. `data/generated/bundle/../build-times.tsv` (each stage: when, stage, status, seconds, peak MB) and
   `<atlas builds>/timings.tsv` (each atlas step), appended, outside every build folder.
Owner 2026-12-04, said while this was built: "we dont need to test curation review app always it is a dev app in
background": `pytest-chunked.sh` leaves the 26 `test_curation_review*` files out unless `--with-review` or an `--only`
names them (113 -> 87 chunks), and `release_follows.pipeline_tests` leaves them out; fast-fail still runs them when
`tools/curation-review/` changes.
