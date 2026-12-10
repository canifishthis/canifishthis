# T1493 lane C: the front door (step 5), finds

## C1 (chore/T1493-front-door)

- Verbs: `scripts/front-door.sh` holds setup, lane, lanes, sync, pr, why-red, clean, doctor; the Makefile only calls it.
  `make setup` in the main checkout still runs `bootstrap.sh --setup-only`; in a worktree it runs `worktree-setup.sh`
  (now also links the debug keystore, `.env`, `cache`, and runs `clean`). `rc` / `rollback-data` print only; `prod` as before.
- `clean` removes a worktree only when a MERGED PR's head equals the branch tip, the tree has no uncommitted or
  untracked file, and it is not the main checkout or the running one. An ancestor of main is NOT proof: a fresh lane
  with no commit is one (lanes A, B, D were all "merged" by that test, a bug caught in the first dry run).
- `make pr` ends in `before_pr.sh --enqueue`, so G8's behaviours stay there. For a `release/*` base that script still
  refuses (it wants the trunk: ticket item 3, lane A's file); `make pr BASE=release/x.y` pushes and opens the PR and
  then shows that refusal until lane A lands it.
- Proof (number): 4 new tests in pipeline/tests/test_front_door.py + 12 in test_makefile.py pass; `make doctor` on this
  Mac: 66 % disk, 618 $TMPDIR entries (6 GB), 5 worktrees, nothing over a limit. SHIPPING.md: 47 lines (cap 60).
- Unverified: `make lane` end to end against real GitHub, `make pr`, `make sync` (no PR was opened by them in this lane).
- The existing `test_the_verbs_wrap_today_s_commands` pinned `make setup` to bootstrap.sh; it now pins front-door.sh.
