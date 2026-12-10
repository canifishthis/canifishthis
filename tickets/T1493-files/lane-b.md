# T1493 — Lane B notes (step 1: flakes out, gates side by side)

Lane B of the T1493 CI/CD work (2026-12-09). Finds and proofs per PR; the ticket file is not edited here.

## B1 — two gates side by side (branch test/T1493-b1-side-by-side)

What changed:
- `app/vitest.config.ts`: the local worker cap is a third of the cores (6 on this 18-core Mac), was half (9);
  `VITEST_MAX_WORKERS` sets it for one run (a whole number, else the config throws); CI stays at 2. The render
  project has an explicit 30 s per-test timeout, as the logic project (it had vitest's 5 s).
- `pipeline/tests/machine_state.py`: pytest's `tmp_path` root is per checkout (`<tmp>/pytest-wt-<name>-<8 hex>`,
  `worktree_temproot`), no longer the shared `pytest-of-<user>` two gates raced on (T1453). Pinned by
  `test_each_checkout_has_its_own_tmp_path_root`. `pytest-chunked.sh` already gives each chunk its own `--basetemp`.

Measured (whole vitest suite, two worktrees at once through heavy.sh, other lanes' tests running too):

| run | workers each | result | wall |
|---|---|---|---|
| baseline (origin/main) | 9 + 9 | one suite exit 1: `Timeout calling "onTaskUpdate"`, all 10,906 tests passed | 442 s, 429 s |
| B1 cap | 6 + 6 | both pass, 0 errors | 532 s, 533 s (load average 85-116) |

The second baseline suite started 60 s after the first (heavy.sh's ramp); the capped pair started together.

Proof, two full gates at once: see "B1 gates" below.

## For other lanes (snippets, not edited here)

- Lane C (`make clean`): the pytest roots are now `$TMPDIR/pytest-wt-*` (one per checkout); prune them with the
  worktree they belong to, beside `pytest-of-*`.
- Six vitest tests run over 60 s in a lone suite (baseline JSON reporter): the system-text sweeps (water-regs 163 s,
  more 110 s, shell-map 91 s, sheets-states 70 s, spots-first-run 70 s) and `tools/seo/site.test.ts` (T1042, 82 s).
  The step-1 rule "over 60 s outside the slow tier fails" needs a vitest slow tier for them first (B2+).

## Red-then-green (gate-history.tsv, 2026-12-05 00:11 to 12-09 20:47)

129 full gates; 38 FAIL; 25 FAIL followed by a PASS on the same worktree and branch within the hour (19.4 % of full
runs; 18 of the 25 were the app suite alone). The file has no tree hash, so a real fix between the two runs is not
told apart from a flake: an upper bound. Measured by the script in B2's PR once each gate line carries its tree.
