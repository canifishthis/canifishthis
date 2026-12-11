# T1493 spec: pipeline shards balanced by measured time (A2, G18)

**Problem.** `pipeline/tests/shard.py` placed each test file by its path's CRC32: the four legs ran 136-340 s of
tests (spread 46 %, `baseline.md`). With `--dist loadfile` one file also never splits across workers, so the
slowest file (test_dfo_vectors.py, ~154 s on one worker) set shard 4's floor.

**Rule.** The universe is every `test_*.py` under `pipeline/` and `tools/`, sorted. Files are placed longest first
(LPT) into the shard with the least time so far; ties by path, then the lowest shard. Each file's time is its sum in
`pipeline/tests/shard_times.json`; a file not named there counts the median. Same tree → same plan on every
runner; each file in exactly one shard for any N (the plan is a map over the universe). A path outside the
universe keeps the CRC32 rule (none exists; kept so a stray path is still placed, never dropped).

**Times file.** Generated, never typed: `python -m pipeline.tests.shard --write <junit.xml>...` sums each file's
testcase times (pytest's JUnit `time` = setup + call + teardown) from CI's per-shard reports (artifacts
`timings-pipeline-<i>-<run>`, step 0). Refresh it when the guard below fails or a step's proof asks.

**Guard.** `test_ci_shards.py`: the plan over this tree and the committed times keeps the four legs within 15 %
of each other; at least 80 % of the universe is named in the times file. A new slow file that unbalances CI fails
here first, with the command that fixes it.

**Not changed.** What runs: the marker expression, `-n auto --dist loadfile`, the partition proof, every test.
Only which runner a file lands on.

**Large files split, assertions kept.** The DFO vectors' 7 mutation rebuilds (`test_dfo_vectors_mutations.py`) and
the two whole-corpus review-mark tests (`test_review_marks_corpus.py`) move to their own files so loadfile can run
them beside their old files; the `mini_chain` build is shared by the xdist workers of one run (a lock in the run's
base temp). Not `slow`: `slow` never runs in CI, and nothing else guards the marks or the DFO vectors on a PR (G14).
