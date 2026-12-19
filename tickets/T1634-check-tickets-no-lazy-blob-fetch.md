# T1634 — The ticket check hangs CI on a blobless checkout: rename detection fetches old files from GitHub

Status: DONE — 595bde861; the ticket check reads first adds without rename detection; no lazy blob fetch in CI (#1100)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1634 | The ticket check hangs CI on a blobless checkout: rename detection fetches old files from GitHub | DONE | 595bde861 | — |

Release: this release
Affects: repo only

Source: the Mac chat's 1.1.0 queue run, 2026-12-18. Owner's brief, verbatim: "If a PR goes red or conflicts, fix the
cause. Never skip a guard."

## What happened

CI checks out with `fetch-depth: 0, filter: "blob:none"` (no old file contents). `readRepo` in
`app/tools/check-tickets.mjs` asks `git log --diff-filter=A --format=%H -- tickets <legacy dir>` for the first commit
that added a ticket. That log runs rename detection, which reads the contents of added/deleted pairs: in a blobless
clone git fetches each one lazily from GitHub. When the runner's link to GitHub stalls, the fetch waits out
`Connection timed out after 300000 milliseconds` / `could not fetch … from promisor remote`, the gate fails and the
merge queue drops the PR (reason failed_checks). On 2026-12-18/19 this dropped #1084 (app `check:fast`), #1086 (docs
ledger job) and #1082 (app gates, run 50425563014); none of them touched the ticket check.

## Fix

`--no-renames` on that one log. The answer does not change: only the oldest commit of the list is used (`first`), and
turning renames off only adds commits (a rename inside the two folders shows as an add of the new path), all newer
than the first add, since a file must be added before it can be renamed. Checked on main (f2c09f14c):

- with renames: 1166 commits, oldest af055fb20; `--no-renames`: 1183 commits, oldest af055fb20 (the same).
- a blobless clone (`--filter=blob:none`) with `GIT_NO_LAZY_FETCH=1`: the old log fails `could not fetch 90facf3d…
  from promisor remote` (rc 128); `--no-renames` returns 1167 lines, oldest af055fb20, rc 0.
- the whole `node app/tools/check-tickets.mjs` in that clone, lazy fetch off: unpatched rc 1 (`could not fetch
  404a2999… from promisor remote`), patched rc 0 ("ticket ledger whole").

No guard is skipped or loosened: the same check reads the same commits.
