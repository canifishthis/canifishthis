# T1281 — A docs-only PR runs the docs tests, not the whole gate

Status: OPEN — built on `build/T1281-docs-only-gate`, PR in review.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1281 | A docs-only PR runs the docs tests, not the whole gate | OPEN — in review | — | merge; then fill the commit hashes |

Source: #410 (a ticket-text PR) took 2342 s in `scripts/before_pr.sh`, with five runs queued behind it.

## Work
`before_pr.sh` asks `scripts/ci_paths.py docs-only`: every path changed against the merge base with origin/main (commits,
working tree, new files; renames list both paths) is PROSE (`*.md`, `tickets/ids/*`) in CI's docs area and no other (a .py or image under docs/ is read by tests that rglob the repo: full gate). The diff is the union of commits, index, working tree and untracked. Then: the title, `check-tickets`
and `DOCS_APP_TESTS` (docs-ci's four vitest files and the outreach templates'), one line `before-pr: PASS (docs-only: …)`.
Anything else, an empty diff or a diff that cannot be computed: the full gate, with the reason printed. No pipeline test
reads a prose docs-only path (pinned by `test_workflow_pins.py`, which also pins the app side, every test root), so no marker is needed.

## Acceptance
Classifier tests (docs, mixed, rename out of code, deleted code, unknown file, diff failure); the full-gate line unchanged.

Depends: none. Size: S. Owner: done (below).

## Owner

- [x] 2026-11-28 — Proposal to him: "a docs-only PR skips the heavy part of the gate. It changes a gate rule, so it waits
  for your word." His answer: "This is good ... Do it".
