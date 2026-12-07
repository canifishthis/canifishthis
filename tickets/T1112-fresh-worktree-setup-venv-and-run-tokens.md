# T1112 — A fresh worktree cannot pass the pre-push hook or read the workers' reports: one setup command

Status: DONE (58b288da9).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1112 | A fresh worktree cannot pass the pre-push hook (no `.venv`) or read the workers' reports (no run tokens): one setup command | DONE — 0.12.0, tooling | 58b288da9 | none |

Source: store content chat 2026-11-24 23:50 (three of its lanes hit it), and the planning chat and the iOS chat the
same day. Every chat now works in a scratchpad worktree of origin/main, so every chat hits both.

## What was found
- `scripts/before_push.py` (the build-coho step) fails in a fresh worktree: there is no `.venv` there. Lanes
  symlink the main checkout's `.venv` by hand.
- `pipeline reports` prints UNREAD for both feeds workers from a worktree: the git-ignored run tokens
  `app/workers/feeds/.run-token` and `.run-token.prod` exist only in the main checkout. START-HERE step 0 is half
  blind unless they are symlinked by hand. (The commit hook also needs `pnpm -C app install` once per worktree.)

## Work
1. One command, `scripts/worktree-setup.sh` (or a `--setup` on an existing tool): from inside a worktree it finds
   the main checkout (`git worktree list`), links its `.venv` and the two run tokens (read-only use), runs the pnpm
   install, sets `core.hooksPath`, and prints what it did. It never copies a secret and never writes into the main
   checkout.
2. `before_push.py` and `pipeline reports` say exactly that command when they find the venv or a token missing,
   instead of a bare failure or UNREAD.
3. START-HERE step 0 and the chat prompts in the roadmap name the command (one line each).

## Acceptance
In a new worktree: the command, then the pre-push hook passes and `pipeline reports` reads every source. A test
for the missing-venv and missing-token messages.

Severity: medium (every chat loses time; step 0 silently half-read). Release: 0.9.2, tooling. Model: Sonnet.
Size: S. Owner: no.

## Added 2026-11-25 (0.9.1 chat's lanes)
- A fresh worktree also needs the `.venv` link and `PIPELINE_PY` set before `fast-fail.sh` runs; the setup command
  does both.
- The T1083 lane's push failed its own hook (a stale entry in `tools/failures.test.ts`) and the lane ended without
  saying so; the orchestrator found it later. The lane brief template gains one line: a lane's last report states
  the push result and the PR number, or the exact failure.

## Built (2026-12-07)
- `scripts/worktree-setup.sh`: run inside a worktree, it finds the main checkout (`git worktree list`), links `.venv`
  and the two feeds run tokens (only those that exist there; links, never copies, never printed), runs the pnpm
  install, sets `core.hooksPath`, says whether `PIPELINE_PY` is needed (not once `.venv` is linked), and prints each
  step. It refuses in the main checkout and a bare main, writes nothing in the main checkout except the shared git config's `core.hooksPath` (only when it differs), leaves a wrong existing path alone (exit 1), and a second
  run changes nothing. Each step runs on its own (a failed one never skips the next).
- `before_push.py` (missing interpreter, exit 2), `scripts/test-env.sh` (so `fast-fail.sh` and every runner) and
  `pipeline reports` (UNREAD line) name the command. START-HERE (step 0), START-HERE-ios, the roadmap's chat prompts
  and the 0.12.0 restart page "Where" name it too.
- Tests: `pipeline/tests/test_worktree_setup.py` (a temp repo with a worktree and a fake `pnpm`); each message test and
  each script behaviour was shown to fail with its guard removed.
- Not done: the lane-brief line "a lane's last report states the push result and the PR number" (no lane-brief template
  file exists in the repo; the brief is written per chat).
