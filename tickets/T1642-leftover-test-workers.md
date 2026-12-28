# T1642 — `make clean` stops leftover test workers and never removes a worktree something runs in

Status: OPEN — the fix is in its PR; DONE once it is merged

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1642 | `make clean` stops leftover test workers and never removes a worktree something runs in | OPEN | — | merge |

Release: this release
Affects: repo only

Source: the Mac chat, 1.1.0 rc1, 2026-12-21. The owner, asked whether to stop process 53436, verbatim: "yes stop it we should
also make it so this wont happen again".

## What happened
A `node (vitest 1)` worker, started 2026-12-15 01:33 in `wt-t1592/app`, was still using a whole core on 2026-12-21. Its parent
had died, so nothing could stop it, and its worktree had been removed while it ran. Why the parent died is not known.

## What it does
`scripts/front-door.sh clean` (`make clean`; every `worktree-setup.sh` runs it too):
- Stops a vitest worker whose parent died: the process is `node (vitest N)`, its parent is pid 1, it is this user's, and its
  folder is one of this repo's worktrees or is gone. TERM, then KILL after 3 s. Nothing else is matched: a running suite's
  workers have a living parent, and an orphaned server or a `nohup` pytest is left alone.
- Keeps a merged worktree while any process has its folder in it, and names the process.
- When `lsof` cannot say which folders are in use, it says so, stops nothing and removes no worktree.
- `DRY=1` lists both. `make doctor` counts the leftover workers and warns.

## Tests
`pipeline/tests/test_front_door.py`, with a fake `ps` and `lsof` and real processes to stop: only the orphaned workers of
this repo are stopped (one that ignores TERM too); a busy worktree is kept, its near-namesake is not.

## Not covered
A leftover worker lives until the next `make clean` or worktree setup. Leftover pytest processes are not looked for: a
`nohup` run looks the same.
