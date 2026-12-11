# T1493 spec: step 3, CI is the authority; the hook is T0 (G18)

**Why (owner 2026-12-10: "we really want fast prs asap so we can start developement again").** 2026-12-10 the Mac's
gates ran 19.8 h; a full `before_pr.sh` took 31.7 min median (36 runs), the hook 5.4 min (56). Local runs are red then
green on the same tree 16.7 % (full gate, 5/30 trees) and 12.5 % (hook, 6/48); CI is 0.15 % (1/689 runs re-run to
green; `gate_report.py --days 2`). The flaky place is the loaded Mac, and every one of its suites CI runs again.

## 1. The pre-push hook: T0, under 30 s

`.githooks/pre-push` runs `before_push.py --t0` on the pushed refs (stdin, as today). T0 is only:

1. **Commit messages**: `check-commits.mjs --range` per pushed ref (today's step 0).
2. **Ticket ledger**: `node app/tools/check-tickets.mjs` (~1 s).
3. **Cheap format checks on the changed files** (base..ref plus the working tree; no code formatter exists in this
   repo): conflict markers, `bash -n` on changed `*.sh`, `py_compile` on changed `*.py`, no tracked `node_modules`,
   `scripts/check-format-pairs.py`. Each is a `ci-fast` step (docs-ci.yml `CI_FAST_STEPS`), so CI is the twin.
4. **Secrets scan** of the pushed diff's added lines: `scripts/secrets_scan.py` (standard library, a fixed pattern list:
   private-key headers, AWS/R2 access-key ids, GitHub tokens `gh[pousr]_`, Mapbox secret `sk.` tokens, a non-empty
   `REPORT_SALT=` / `CONFIRM_PROD=` assignment). A hit names file:line and the pattern, never the value. Step 10 adds
   gitleaks in CI; this stays the local one.

No vitest, no pytest suite, no `related_tests`, no heavy.sh, no machine lock (T1144's lock was for suites). The hook
prints its seconds and writes its gate-log line (stage `pre-push`, as today). Over 30 s prints a WARNING naming the
slowest step (never a failure: a slow disk is not a red commit).

## 2. `before_pr.sh --enqueue`: arm the queue, no local suites

Kept (G8): PR found and OPEN; base is the trunk (a `release/*` base still refused, G7); HEAD clean and equal to the
PR's head; title check (Conventional Commits, length with ` (#N)`); an armed auto-merge disarmed first.
Added: `mergeStateStatus` `DIRTY` (a conflict) refuses, naming `make sync`.
Then at once `gh pr merge N --merge --auto --match-head-commit <head>`: GitHub adds the PR to the merge queue when the
required `ci ok` is green; a red `ci ok` leaves it out. Last line:
`before-pr: enqueued #N at <sha12>: GitHub merges it when ci ok passes (make why-red PR=N if it turns red)`.
Gate-log line: stage `before-pr:enqueue`, its seconds. Docs-only and full PRs take the same path (CI's docs area
already runs check-tickets and the docs tests). `make pr` keeps calling it; nothing else changes there.

## 3. The local full run, behind one flag (a CI outage)

`CI_OUTAGE="<reason>"` (an empty reason refused, the reason printed): the hook runs today's
`before_push.py --changed --pre-push --no-tier`, and `--enqueue` runs today's full or docs-only gate before arming,
both unchanged. `before_pr.sh --title …` (no `--enqueue`) stays the hand-run local gate. `scripts/gate_proof.py` and
T1422's tree proof stay, used only on these paths.

## Fails closed

The queue is the guard: no green `ci ok`, no merge (ruleset 14082789; `ci ok` is pending until all four workflows
finish, spec-ci-ok.md). The hook never decides a merge. `secrets_scan.py` and the format checks exit 1 on a hit; a
missing tool (node, the venv) fails the hook as today, naming `--no-verify` as the emergency skip.

## Not changed

CI workflows, the merge queue, `ci ok`, ci_paths.py areas, the release preflight (step 7 trims it), heavy.sh.

## Docs moved in the same PR

AGENTS W47 hook and `before_pr.sh` lines (net zero lines: AGENTS is at its budget), rule 18's Tier 1/2 wording if it
names the hook, `.githooks/pre-push` header, `scripts/README.md`, `before_push.py` / `before_pr.sh` docstrings,
`docs/runbooks/*` lines that tell a person to wait for the local gate, `pipeline/tests/README.md`.

## Tests

`test_before_push.py`: `--t0`'s step list holds none of vitest / pytest / related / heavy.sh; each T0 step fails on its
bad input. `test_secrets_scan.py`: each pattern hits, a value is never printed, a clean diff passes. `test_before_pr_enqueue.py`:
arms without running a suite; DIRTY refused; CI_OUTAGE runs the stand-in suites first; an empty CI_OUTAGE refused.
Kept tests for the outage path stay green.

## Proof (against baseline.md, G19)

Hook seconds on a real push (gate-log `pre-push`, median of the next 10: target < 30 s, was 5.4 min); `--enqueue`
seconds (`before-pr:enqueue`, target < 30 s, was 1000-1900 s); PR lead time median (gate_report, was 47.8 min over
12-08..12-10); merge-queue red groups not up (was 0/52).

## Owner question before it lands

The plan said step 3 lands when red-then-green is < 5 % over a week. The local rates are still over it (16.7 % /
12.5 %, one day); CI's is 0.15 %. Asked as a question with these numbers once the PR is reviewed and green.
