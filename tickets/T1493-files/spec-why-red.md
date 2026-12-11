# Spec (G18): `make why-red <PR>` — what a red PR says, in one screen

Why: a red PR costs a turn of "which job, which test, what do I run". The answer is already on GitHub; this verb reads
it and prints it. It builds nothing and keeps no state.

## Source (read only, `gh` only)

1. `gh pr checks <N> --json name,state,link,workflow`: the checks that are `FAILURE` / `CANCELLED` / `TIMED_OUT`.
2. A required check that never ran (the queue's `ci ok` skipped) is named "missing", not green.
3. For each failing run id (from `link`): `gh run view <id> --json jobs`: the failed job and its first failed step.
4. `gh run view <id> --log-failed`: the log of failed steps only. Lines kept: the first 12 matching
   `FAIL|✗|Error|error TS|AssertionError|Timeout|not ok` plus the last 5 lines; secrets are redacted (`***` stays).
5. A PR with no red check but a merge-queue failure: `gh run list --event merge_group --json databaseId,headBranch,conclusion`,
   the run whose branch ends `/pr-<N>-<sha>`. Same steps 3-4.

## Output (stdout, plain, at most 40 lines per failing job)

```
why-red #735: 2 failing checks (app-ci, docs-ci); head 3fb32f6
app-ci / vitest shard 2: step "Run tests" failed
  <the kept lines>
  run locally: make test-app ARGS="<the failing file, when the log names one>"
  run: https://github.com/.../actions/runs/<id>
next: fix, `git commit`, `git push`, then `make pr` again (it re-arms the queue)
```

The "run locally" hint comes from a fixed table (app-ci -> `make test-app`, pipeline-ci -> `make test-py`, docs-ci ->
`node app/tools/check-tickets.mjs`, anything else -> the run link only). Never a guess beyond the table.

## Not in scope / failure modes

- No `gh`, no network, or no PR: it says so in one line and exits 2. A green PR: "no failing check" and exits 0.
- It never reruns, cancels or merges anything. Rerunning a flake is a person's click, not this verb's (guards 14).
- Test: a fake `gh` on PATH feeds canned JSON and a canned log; the test checks the lines above for one red PR, one
  green PR and one queue failure.
