# Lane O: fewer CI jobs per PR (2026-12-10)

GitHub Free runs 20 jobs at once; PR #787's head started 44, so test legs queued 100-240 s.

Changed (steps, not jobs; every check kept, `docs ok` still needs them all):
- docs-ci: `commits`, `workflow-lint`, `secrets` are steps of `ci-fast` (7 jobs -> 4: changes, ledger, ci-fast, ok).
  `ci-fast` asks the `changes` action itself for the workflow-lint gate. Cost: workflow-lint no longer runs on a push
  to main (ci-fast never ran on push); the PR and the merge group lint the same tree.
- mutation: `python` and `typescript` are one job, `mutation`, two gated parts (2 -> 1). Still pull_request only: AGENTS
  rule 33 reads its PR summary.

Not done:
- CodeQL c-cpp: the one C++ file (memory-trim, 19 lines) is real source; the language set is the repo's default-setup
  setting (owner switch), not a workflow. Kept.
- ci-ok.yml starts one ~10 s job per workflow start and finish (up to 8 per PR); needed for the status, not folded.
- `changes` jobs, `*-ok` aggregators, test shards: each feeds a required `needs` chain; left.
